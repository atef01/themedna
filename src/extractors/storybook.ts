import { Node, Project, type ObjectLiteralExpression, type SourceFile } from 'ts-morph';
import type { StorybookData } from '../dna.js';

function tryParseObject(text: string | undefined): Record<string, any> | undefined {
  if (!text) return undefined;
  let s = text.trim();
  s = s.replace(/,(\s*[}\]])/g, '$1');
  s = s.replace(/([{,]\s*)([A-Za-z_][\w-]*)(\s*:)/g, '$1"$2"$3');
  s = s.replace(/'/g, '"');
  try { return JSON.parse(s); } catch { return undefined; }
}

function objProp(obj: ObjectLiteralExpression | undefined, name: string): ObjectLiteralExpression | undefined {
  const p = obj?.getProperty(name);
  if (!p || !Node.isPropertyAssignment(p)) return undefined;
  const init = p.getInitializer();
  return init && Node.isObjectLiteralExpression(init) ? init : undefined;
}

function strProp(obj: ObjectLiteralExpression | undefined, name: string): string | undefined {
  const p = obj?.getProperty(name);
  if (!p || !Node.isPropertyAssignment(p)) return undefined;
  const init = p.getInitializer();
  if (!init) return undefined;
  if (Node.isStringLiteral(init) || Node.isNoSubstitutionTemplateLiteral(init)) return init.getLiteralValue();
  return init.getText().replace(/^['"`]|['"`]$/g, '');
}

export function extractStorybookData(filePaths: string[]): StorybookData[] {
  const project = new Project({ skipAddingFilesFromTsConfig: true, skipFileDependencyResolution: true });
  const out: StorybookData[] = [];

  for (const filePath of filePaths) {
    let sf: SourceFile;
    try { sf = project.addSourceFileAtPath(filePath); } catch { continue; }

    try {
      const defaultExport = sf.getExportAssignments().find(e => !e.isExportEquals()) ?? sf.getExportAssignments()[0];
      const obj = defaultExport?.getExpression();
      if (!obj || !Node.isObjectLiteralExpression(obj)) continue;

      const componentText = strProp(obj, 'component');
      const title = strProp(obj, 'title');
      const componentName = componentText ?? (title ? title.split('/').pop()!.trim() : undefined);

      const argsObj = objProp(obj, 'args');
      const argTypesObj = objProp(obj, 'argTypes');
      const args = tryParseObject(argsObj?.getText());
      const argTypes = tryParseObject(argTypesObj?.getText());

      // Collect JSDoc descriptions from named story exports.
      const descriptions: Record<string, string> = {};
      for (const stmt of sf.getVariableStatements()) {
        if (!stmt.isExported()) continue;
        const jsDoc = stmt.getJsDocs()[0];
        const desc = jsDoc?.getDescription().trim();
        if (!desc) continue;
        for (const decl of stmt.getDeclarations()) {
          descriptions[decl.getName()] = desc;
        }
      }

      out.push({ componentName, args, argTypes, descriptions: Object.keys(descriptions).length ? descriptions : undefined });
    } catch {
      continue;
    }
  }

  return out;
}
