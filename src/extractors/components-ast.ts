import {
  Node,
  Project,
  SyntaxKind,
  type ArrowFunction,
  type ClassDeclaration,
  type FunctionDeclaration,
  type FunctionExpression,
  type JSDoc,
  type Node as TsNode,
  type ParameterDeclaration,
  type PropertySignature,
  type SourceFile,
  type TypeLiteralNode,
} from 'ts-morph';
import type { Component } from '../dna.js';

type Prop = Component['props'][number];
type FunctionLike = FunctionDeclaration | ArrowFunction | FunctionExpression;

const JSX_KINDS = [SyntaxKind.JsxElement, SyntaxKind.JsxSelfClosingElement];

function jsDocText(docs: readonly JSDoc[]): string | undefined {
  const text = docs.map(d => d.getDescription().trim()).filter(Boolean).join(' ').trim();
  return text || undefined;
}

function jsDocDefault(doc: JSDoc | undefined): string | undefined {
  const tag = doc?.getTags().find(t => t.getTagName() === 'default');
  if (!tag) return undefined;
  const text = tag.getText().replace(/^@default\b\s*/, '').trim();
  return text || undefined;
}

/** Collect `name -> default` pairs from a destructured object parameter. */
function destructuredDefaults(param: ParameterDeclaration | undefined): Map<string, string> {
  const map = new Map<string, string>();
  const nameNode = param?.getNameNode();
  if (!nameNode || !Node.isObjectBindingPattern(nameNode)) return map;
  for (const el of nameNode.getElements()) {
    const init = el.getInitializer();
    if (init) map.set(el.getNameNode().getText(), init.getText());
  }
  return map;
}

function propertyType(prop: PropertySignature): string {
  return prop.getTypeNode()?.getText() ?? 'any';
}

function propsFromTypeLiteral(lit: TypeLiteralNode, defaults: Map<string, string>): Prop[] {
  return lit.getProperties().filter(Node.isPropertySignature).map(prop => {
    const doc = prop.getJsDocs()[0];
    return {
      name: prop.getName(),
      type: propertyType(prop),
      isRequired: !prop.hasQuestionToken(),
      defaultValue: jsDocDefault(doc) ?? defaults.get(prop.getName()),
      jsDoc: jsDocText(prop.getJsDocs()),
      kind: 'prop' as const,
    };
  });
}

function propsFromParameter(param: ParameterDeclaration | undefined, sf: SourceFile): Prop[] {
  if (!param) return [];
  const defaults = destructuredDefaults(param);
  const typeNode = param.getTypeNode();
  if (!typeNode) return [];

  // Inline type literal: { variant?: 'a' | 'b' }
  if (Node.isTypeLiteral(typeNode)) return propsFromTypeLiteral(typeNode, defaults);

  // Reference to a local interface / type alias: FooProps
  if (Node.isTypeReference(typeNode)) {
    const name = typeNode.getTypeName().getText();
    const iface = sf.getInterface(name);
    if (iface) {
      return iface.getMembers().filter(Node.isPropertySignature).map(prop => {
        const doc = prop.getJsDocs()[0];
        return {
          name: prop.getName(),
          type: propertyType(prop),
          isRequired: !prop.hasQuestionToken(),
          defaultValue: jsDocDefault(doc) ?? defaults.get(prop.getName()),
          jsDoc: jsDocText(prop.getJsDocs()),
          kind: 'prop' as const,
        };
      });
    }
    const alias = sf.getTypeAlias(name);
    const aliasType = alias?.getTypeNode();
    if (aliasType && Node.isTypeLiteral(aliasType)) return propsFromTypeLiteral(aliasType, defaults);
  }
  return [];
}

function returnsJsx(node: FunctionLike | ClassDeclaration): boolean {
  if (Node.isClassDeclaration(node)) {
    const render = node.getMethod('render');
    return !!render && JSX_KINDS.some(k => render.getDescendantsOfKind(k).length > 0);
  }
  return JSX_KINDS.some(k => node.getDescendantsOfKind(k).length > 0);
}

function isExported(node: TsNode): boolean {
  return Node.isExportable(node) && (node.isExported() || node.isDefaultExport());
}

function componentFromFunction(node: FunctionLike, sf: SourceFile, name: string | undefined): Component | null {
  if (!name || !/^[A-Z]/.test(name)) return null;
  if (!returnsJsx(node) && !isExported(node)) return null;
  const props = propsFromParameter(node.getParameters()[0], sf);
  return {
    name,
    framework: 'react',
    file: sf.getFilePath(),
    importPath: sf.getFilePath(),
    description: jsDocText(node.getJsDocs()),
    props,
    variants: {},
  };
}

function componentFromClass(node: ClassDeclaration, sf: SourceFile): Component | null {
  const name = node.getName();
  if (!name || !/^[A-Z]/.test(name)) return null;
  const extendsReact = node.getExtends()?.getText().includes('Component') ?? false;
  if (!returnsJsx(node) && !isExported(node) && !extendsReact) return null;
  const ctor = node.getConstructors()[0];
  const props = propsFromParameter(ctor?.getParameters()[0], sf);
  return {
    name,
    framework: 'react',
    file: sf.getFilePath(),
    importPath: sf.getFilePath(),
    description: jsDocText(node.getJsDocs()),
    props,
    variants: {},
  };
}

/**
 * Parse TypeScript/TSX files with the TypeScript AST (via ts-morph) and extract
 * React/Next.js components with exact prop types, defaults and JSDoc.
 *
 * Files that fail to parse are logged and skipped rather than throwing.
 */
export function extractComponentsAST(filePaths: string[]): Component[] {
  const project = new Project({
    skipAddingFilesFromTsConfig: true,
    skipFileDependencyResolution: true,
  });

  const components: Component[] = [];

  for (const filePath of filePaths) {
    let sf: SourceFile;
    try {
      sf = project.addSourceFileAtPath(filePath);
    } catch (err) {
      console.warn(`[themedna] AST: skipping ${filePath} — ${(err as Error).message}`);
      continue;
    }

    try {
      for (const fn of sf.getFunctions()) {
        const c = componentFromFunction(fn, sf, fn.getName());
        if (c) components.push(c);
      }
      for (const decl of sf.getVariableDeclarations()) {
        const init = decl.getInitializer();
        if (init && (Node.isArrowFunction(init) || Node.isFunctionExpression(init))) {
          const name = decl.getName();
          if (name && /^[A-Z]/.test(name)) {
            const c = componentFromFunction(init, sf, name);
            if (c) components.push(c);
          }
        }
      }
      for (const cls of sf.getClasses()) {
        const c = componentFromClass(cls, sf);
        if (c) components.push(c);
      }
    } catch (err) {
      console.warn(`[themedna] AST: failed to parse ${filePath} — ${(err as Error).message}`);
      continue;
    }
  }

  return components;
}