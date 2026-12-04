import path from 'node:path';
import fs from 'node:fs';
import type { Ctx } from '../context.js';
import type { Layout, LayoutShell, LayoutRoute } from '../dna.js';
import { Project, SyntaxKind, type SourceFile, type JsxElement, type JsxSelfClosingElement, type Node as TsNode, type PropertyAssignment, type ObjectLiteralExpression } from 'ts-morph';

export interface LayoutData {
  shell: LayoutShell[];
  routes: LayoutRoute[];
  graph: string;
}

function findAppDir(root: string): string | null {
  const appDir = path.join(root, 'app');
  if (fs.existsSync(appDir)) return appDir;
  const srcAppDir = path.join(root, 'src', 'app');
  if (fs.existsSync(srcAppDir)) return srcAppDir;
  return null;
}

function findLayoutFiles(appDir: string): string[] {
  const layouts: string[] = [];
  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name === 'layout.tsx' || entry.name === 'layout.jsx' || entry.name === 'layout.ts' || entry.name === 'layout.js') {
        layouts.push(full);
      }
    }
  }
  walk(appDir);
  return layouts;
}

function findPageFiles(appDir: string): string[] {
  const pages: string[] = [];
  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name === 'page.tsx' || entry.name === 'page.jsx' || entry.name === 'page.ts' || entry.name === 'page.js') {
        pages.push(full);
      }
    }
  }
  walk(appDir);
  return pages;
}

function getRelativePath(root: string, full: string): string {
  return path.relative(root, full).split(path.sep).join('/');
}

function extractShellComponentsFromLayout(text: string, filePath: string, project: Project): LayoutShell[] {
  const sf = project.createSourceFile(filePath, text, { overwrite: true });
  const shells: LayoutShell[] = [];

  function getTagName(node: JsxElement | JsxSelfClosingElement): string {
    if (node.getKind() === SyntaxKind.JsxSelfClosingElement) {
      return (node as JsxSelfClosingElement).getTagNameNode().getText();
    }
    // For JsxElement, the opening element has the tag name
    const openingElement = (node as JsxElement).getOpeningElement();
    if (openingElement) {
      return openingElement.getTagNameNode().getText();
    }
    return '';
  }

  function visitJsxElement(node: JsxElement | JsxSelfClosingElement) {
    const tagName = getTagName(node);
    if (!tagName) return;
    if (tagName.toLowerCase() === 'children') return;
    const componentName = tagName.split('.').pop() ?? tagName;
    if (/^[A-Z]/.test(componentName)) {
      shells.push({ component: componentName, file: filePath });
    }
    for (const child of node.getChildren()) {
      if (child.getKind() === SyntaxKind.JsxElement || child.getKind() === SyntaxKind.JsxSelfClosingElement) {
        visitJsxElement(child as JsxElement | JsxSelfClosingElement);
      }
    }
  }

  for (const descendant of sf.getDescendants()) {
    if (descendant.getKind() === SyntaxKind.JsxElement || descendant.getKind() === SyntaxKind.JsxSelfClosingElement) {
      visitJsxElement(descendant as JsxElement | JsxSelfClosingElement);
    }
  }

  return shells;
}

function extractRoutesFromPages(pageFiles: string[], root: string, project: Project): LayoutRoute[] {
  const routes: LayoutRoute[] = [];
  for (const pageFile of pageFiles) {
    const rel = getRelativePath(root, pageFile);
    // Extract route path from the app directory structure
    // e.g., app/page.tsx -> /
    //       app/dashboard/page.tsx -> /dashboard
    //       app/(auth)/login/page.tsx -> /login (route groups)
    const appPrefix = rel.startsWith('app/') ? 'app/' : rel.startsWith('src/app/') ? 'src/app/' : '';
    const withoutApp = rel.replace(new RegExp('^' + appPrefix), '');
    const routePath = withoutApp
      .replace(/\\/g, '/')
      .replace(/(^|\/)page\.(tsx|jsx|ts|js)$/, '')
      .split('/')
      .filter(seg => seg && !seg.startsWith('(') && !seg.endsWith(')')) // skip route groups
      .map(seg => seg.startsWith('[') && seg.endsWith(']') ? `:${seg.slice(1, -1)}` : seg)
      .join('/');
    const finalPath = routePath === '' ? '/' : `/${routePath}`;

    let componentName = 'Page';
    const text = fs.readFileSync(pageFile, 'utf8');
    const sf = project.createSourceFile(pageFile, text, { overwrite: true });
    for (const decl of sf.getVariableDeclarations()) {
      const init = decl.getInitializer();
      if (init && (init.getKind() === SyntaxKind.ArrowFunction || init.getKind() === SyntaxKind.FunctionExpression)) {
        const name = decl.getName();
        if (name && /^[A-Z]/.test(name)) {
          componentName = name;
          break;
        }
      }
    }
    if (componentName === 'Page') {
      for (const fn of sf.getFunctions()) {
        if (fn.isDefaultExport() || fn.isExported()) {
          const name = fn.getName();
          if (name && /^[A-Z]/.test(name)) {
            componentName = name;
            break;
          }
        }
      }
    }

    const layout = findLayoutForPage(pageFile, root);
    routes.push({ path: finalPath, component: componentName, layout });
  }
  return routes;
}

function findLayoutForPage(pageFile: string, root: string): string | null {
  const pageDir = path.dirname(pageFile);
  let current = pageDir;
  while (current !== root) {
    const layoutFiles = fs.readdirSync(current).filter(f => f.startsWith('layout.'));
    if (layoutFiles.length > 0) {
      return getRelativePath(root, path.join(current, layoutFiles[0]));
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

function generateMermaidGraph(shell: LayoutShell[], routes: LayoutRoute[], framework: 'react' | 'angular'): string {
  if (shell.length === 0 && routes.length === 0) {
    return '';
  }
  const lines: string[] = ['graph TD'];
  const seen = new Set<string>();

  if (framework === 'react') {
    lines.push('    Root[Root Layout / app/layout.tsx]');
    for (const s of shell) {
      const nodeId = s.component.replace(/[^a-zA-Z0-9]/g, '_');
      if (!seen.has(nodeId)) {
        lines.push(`    ${nodeId}[${s.component}]`);
        lines.push(`    Root --> ${nodeId}`);
        seen.add(nodeId);
      }
    }

    const layoutGroups = new Map<string, LayoutRoute[]>();
    for (const r of routes) {
      const key = r.layout ?? 'Root';
      if (!layoutGroups.has(key)) layoutGroups.set(key, []);
      layoutGroups.get(key)!.push(r);
    }

    for (const [layout, rs] of layoutGroups) {
      if (layout === 'Root') {
        for (const r of rs) {
          const nodeId = r.component.replace(/[^a-zA-Z0-9]/g, '_');
          if (!seen.has(nodeId)) {
            lines.push(`    ${nodeId}[${r.component} (${r.path})]`);
            lines.push(`    Root --> ${nodeId}`);
            seen.add(nodeId);
          }
        }
      } else {
        const layoutId = layout.replace(/[^a-zA-Z0-9]/g, '_');
        if (!seen.has(layoutId)) {
          lines.push(`    ${layoutId}[Layout: ${layout}]`);
          for (const s of shell) {
            const shellId = s.component.replace(/[^a-zA-Z0-9]/g, '_');
            if (s.file === layout || s.file?.includes(layout)) {
              lines.push(`    Root --> ${layoutId}`);
              break;
            }
          }
          seen.add(layoutId);
        }
        for (const r of rs) {
          const nodeId = r.component.replace(/[^a-zA-Z0-9]/g, '_');
          if (!seen.has(nodeId)) {
            lines.push(`    ${nodeId}[${r.component} (${r.path})]`);
            lines.push(`    ${layoutId} --> ${nodeId}`);
            seen.add(nodeId);
          }
        }
      }
    }
  } else {
    lines.push('    Root[Root Component / app.component.ts]');
    lines.push('    RouterOutlet[Router Outlet]');
    lines.push('    Root --> RouterOutlet');
    seen.add('Root');
    seen.add('RouterOutlet');

    for (const s of shell) {
      const nodeId = s.component.replace(/[^a-zA-Z0-9]/g, '_');
      if (!seen.has(nodeId)) {
        lines.push(`    ${nodeId}[${s.component}]`);
        lines.push(`    Root --> ${nodeId}`);
        seen.add(nodeId);
      }
    }

    for (const r of routes) {
      const nodeId = r.component.replace(/[^a-zA-Z0-9]/g, '_');
      if (!seen.has(nodeId)) {
        lines.push(`    ${nodeId}[${r.component} (${r.path})]`);
        lines.push(`    RouterOutlet --> ${nodeId}`);
        seen.add(nodeId);
      }
    }
  }

  return lines.join('\n');
}

export async function extractLayout(ctx: Ctx): Promise<LayoutData> {
  const shell: LayoutShell[] = [];
  const routes: LayoutRoute[] = [];

  if (ctx.isAngular) {
    const rootComponent = ctx.src.find(s => /app\.component\.(ts|html)$/.test(s.rel));
    if (rootComponent) {
      const text = rootComponent.text;
      const componentMatches = text.match(/<app-([a-z-]+)><\/app-\1>/g);
      if (componentMatches) {
        for (const match of componentMatches) {
          const componentName = match.replace(/<\/?app-([a-z-]+)>/g, '$1').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('');
          shell.push({ component: componentName, file: rootComponent.rel });
        }
      }
    }

    const routingFiles = ctx.files.filter(f => /(app-routes|app\.routes|app-routing\.module)\.(ts|js)$/.test(f));
    for (const routeFile of routingFiles) {
      const text = fs.readFileSync(routeFile, 'utf8');
      const project = new Project({ skipAddingFilesFromTsConfig: true, skipFileDependencyResolution: true });
      try {
        const sf = project.createSourceFile(routeFile, text, { overwrite: true });
        for (const obj of sf.getDescendantsOfKind(SyntaxKind.ObjectLiteralExpression)) {
          for (const prop of obj.getProperties()) {
            if (prop.getKind() === SyntaxKind.PropertyAssignment) {
              const propAssign = prop as PropertyAssignment;
              const key = propAssign.getName();
              if (key === 'path' || key === 'component') {
                const routeObj = propAssign.getParent() as ObjectLiteralExpression;
                const pathProp = routeObj.getProperty('path');
                const componentProp = routeObj.getProperty('component') || routeObj.getProperty('loadComponent');
                if (pathProp && componentProp) {
                  const pathInit = pathProp.asKindOrThrow(SyntaxKind.PropertyAssignment).getInitializer();
                  const compInit = componentProp.asKindOrThrow(SyntaxKind.PropertyAssignment).getInitializer();
                  if (pathInit && compInit) {
                    const routePath = pathInit.getText().replace(/['"]/g, '') ?? '';
                    const componentName = compInit.getText().replace(/['"]/g, '') ?? '';
                    if (routePath && componentName) {
                      routes.push({ path: routePath.startsWith('/') ? routePath : `/${routePath}`, component: componentName, layout: null });
                    }
                  }
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn(`[themedna] Layout: failed to parse ${routeFile} — ${(err as Error).message}`);
      }
    }
  } else {
    const appDir = findAppDir(ctx.root);
    if (appDir) {
      const layoutFiles = findLayoutFiles(appDir);
      const project = new Project({ skipAddingFilesFromTsConfig: true, skipFileDependencyResolution: true });
      for (const layoutFile of layoutFiles) {
        try {
          const text = fs.readFileSync(layoutFile, 'utf8');
          const shells = extractShellComponentsFromLayout(text, getRelativePath(ctx.root, layoutFile), project);
          for (const s of shells) {
            if (!shell.some(existing => existing.component === s.component && existing.file === s.file)) {
              shell.push(s);
            }
          }
        } catch (err) {
          console.warn(`[themedna] Layout: failed to parse ${layoutFile} — ${(err as Error).message}`);
        }
      }

      const pageFiles = findPageFiles(appDir);
      routes.push(...extractRoutesFromPages(pageFiles, ctx.root, project));
    }
  }

  const graph = generateMermaidGraph(shell, routes, ctx.isAngular ? 'angular' : 'react');
  return { shell, routes, graph };
}