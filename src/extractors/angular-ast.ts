import fs from 'node:fs';
import path from 'node:path';
import { parseTemplate } from '@angular/compiler';
import {
  Node,
  Project,
  type ClassDeclaration,
  type Decorator,
  type JSDoc,
  type ObjectLiteralExpression,
  type SourceFile,
} from 'ts-morph';
import type { Component } from '../dna.js';

type Prop = Component['props'][number];

function jsDocText(docs: readonly JSDoc[]): string | undefined {
  const text = docs.map(d => d.getDescription().trim()).filter(Boolean).join(' ').trim();
  return text || undefined;
}

/** First argument of a decorator call, if it is an object literal (`@Component({...})`). */
function decoratorObject(dec: Decorator): ObjectLiteralExpression | undefined {
  const arg = dec.getCallExpression()?.getArguments()[0];
  return arg && Node.isObjectLiteralExpression(arg) ? arg : undefined;
}

/** Read a string-literal property from an object literal (e.g. `selector`, `templateUrl`). */
function objString(obj: ObjectLiteralExpression | undefined, name: string): string | undefined {
  const prop = obj?.getProperty(name);
  if (!prop || !Node.isPropertyAssignment(prop)) return undefined;
  const init = prop.getInitializer();
  if (!init) return undefined;
  if (Node.isStringLiteral(init) || Node.isNoSubstitutionTemplateLiteral(init)) return init.getLiteralValue();
  return undefined;
}

/** `@Input({ required: true })` */
function inputRequired(obj: ObjectLiteralExpression | undefined): boolean {
  const req = obj?.getProperty('required');
  if (req && Node.isPropertyAssignment(req)) return req.getInitializer()?.getText() === 'true';
  return false;
}

/** `new EventEmitter<T>()` -> `T`, otherwise `EventEmitter`. */
function eventEmitterType(init: string): string {
  const m = init.match(/EventEmitter\s*<([^>]+)>/);
  return m ? m[1].trim() : 'EventEmitter';
}

function propsFromClass(cls: ClassDeclaration): Prop[] {
  const props: Prop[] = [];

  for (const prop of cls.getProperties()) {
    const name = prop.getName();
    const jsDoc = jsDocText(prop.getJsDocs());
    const inputDec = prop.getDecorators().find(d => d.getName() === 'Input');
    const outputDec = prop.getDecorators().find(d => d.getName() === 'Output');

    if (inputDec) {
      const required = inputRequired(decoratorObject(inputDec)) || prop.hasExclamationToken();
      props.push({
        name,
        type: prop.getTypeNode()?.getText() ?? 'any',
        isRequired: required,
        jsDoc,
        kind: 'input',
      });
      continue;
    }

    if (outputDec) {
      const init = prop.getInitializer()?.getText() ?? '';
      props.push({ name, type: eventEmitterType(init), isRequired: false, jsDoc, kind: 'output' });
      continue;
    }

    // Signal-based APIs: input<T>() / input.required<T>() / output<T>()
    const init = prop.getInitializer();
    if (init && Node.isCallExpression(init)) {
      const expr = init.getExpression().getText();
      const typeArg = init.getTypeArguments()[0]?.getText();
      if (expr === 'input' || expr === 'input.required') {
        props.push({
          name,
          type: typeArg ?? 'inferred',
          isRequired: expr === 'input.required',
          defaultValue: init.getArguments()[0]?.getText(),
          jsDoc,
          kind: 'input',
        });
      } else if (expr === 'output') {
        props.push({ name, type: typeArg ?? 'void', isRequired: false, jsDoc, kind: 'output' });
      }
    }
  }

  return props;
}

/** Parse an Angular template and collect the attribute/input/output names it uses. */
function templateUsage(template: string, url: string): string[] {
  const result = parseTemplate(template, url);
  if (result.errors && result.errors.length) {
    throw new Error(result.errors[0].msg ?? 'template parse error');
  }
  const names = new Set<string>();
  const walk = (n: any): void => {
    for (const a of n.attributes ?? []) names.add(a.name);
    for (const i of n.inputs ?? []) names.add(i.name);
    for (const o of n.outputs ?? []) names.add(o.name);
    if (Array.isArray(n.children)) for (const c of n.children) walk(c);
  };
  for (const n of result.nodes) walk(n);
  return [...names];
}

function componentFromClass(cls: ClassDeclaration, sf: SourceFile): Component | null {
  const name = cls.getName();
  if (!name) return null;
  const dec = cls.getDecorator('Component');
  if (!dec) return null;

  const obj = decoratorObject(dec);
  const selector = objString(obj, 'selector');
  const templateUrl = objString(obj, 'templateUrl');
  const inlineTemplate = objString(obj, 'template');

  let usage: string[] = [];
  try {
    let template = inlineTemplate;
    let url: string = sf.getFilePath();
    if (templateUrl) {
      url = path.resolve(path.dirname(sf.getFilePath()), templateUrl);
      template = fs.readFileSync(url, 'utf8');
    }
    if (template) usage = templateUsage(template, url);
  } catch (err) {
    console.warn(`[themedna] Angular AST: template parse failed for ${name} — ${(err as Error).message}`);
  }

  return {
    name,
    framework: 'angular',
    file: sf.getFilePath(),
    importPath: sf.getFilePath(),
    selector,
    description: jsDocText(cls.getJsDocs()),
    props: propsFromClass(cls),
    variants: {},
    templateUsage: usage,
  };
}

/**
 * Parse Angular `.ts` files with the TypeScript AST (via ts-morph), extract
 * `@Component` classes with their `@Input`/`@Output` (and signal-based) APIs,
 * and read each component's HTML template with `@angular/compiler` to capture
 * selector + template usage attributes.
 *
 * Files that fail to parse are logged and skipped rather than throwing.
 */
export function extractAngularComponentsAST(filePaths: string[]): Component[] {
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
      console.warn(`[themedna] Angular AST: skipping ${filePath} — ${(err as Error).message}`);
      continue;
    }

    try {
      for (const cls of sf.getClasses()) {
        const c = componentFromClass(cls, sf);
        if (c) components.push(c);
      }
    } catch (err) {
      console.warn(`[themedna] Angular AST: failed to parse ${filePath} — ${(err as Error).message}`);
      continue;
    }
  }

  return components;
}