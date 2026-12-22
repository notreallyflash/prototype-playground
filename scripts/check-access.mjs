// Fails if a server entry point could forget its own access check. The proxy
// is the first layer; this keeps the second one (D-16, C-15) from being
// skipped silently, which the experiments showed is easy
// (ACCESS_ARCHITECTURE.md, weakness 3).
//
// It parses the code (TypeScript's parser), so a check mentioned in a comment
// or a string doesn't count, and the check must be the first statement of the
// function: nothing private can run before it, and no branch can skip it.
//
//   npm run check:access      (part of npm run verify)
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "..");

/** Open by design. Each needs a reason, and some still have rules. */
const OPEN = {
  "app/layout.tsx": "the root layout wraps the sign-in page too; it must not read private data",
  "app/login/page.tsx": "the sign-in page",
  "app/api/auth/login/route.ts": "signing in",
  "app/api/auth/logout/route.ts": "signing out",
  "app/thumbnails/[file]/route.ts": "decides per file: a session, or a public prototype",
};

const HTTP_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);
/** Handlers that change state: they must check the origin first (D-21). */
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
/** The sign-in routes: each re-exports one handler, which starts with authWriteDenied. */
const AUTH_ROUTES = { "app/api/auth/login/route.ts": "signIn", "app/api/auth/logout/route.ts": "signOut" };
const AUTH_MODULE = "lib/access/auth-routes.ts";
const CODE = /\.(tsx?|jsx?|mjs)$/;
/** Next's metadata routes, written as code: served as their own URLs. */
const METADATA_ROUTES = new Set(["opengraph-image", "twitter-image", "icon", "apple-icon", "sitemap", "robots", "manifest"]);
/** The same, as static files (icon.png, opengraph-image.jpg, robots.txt …). */
const STATIC_METADATA = /^(favicon|icon\d*|apple-icon\d*|opengraph-image\d*|twitter-image\d*|robots|sitemap|manifest)(\.alt)?\.(ico|png|jpe?g|gif|svg|webp|txt|xml|json|webmanifest)$/;
/** Modules that read private prototype data. Open files (the root layout, not-found pages) must not use them. */
const PRIVATE_MODULES = [
  /(^@|\.)\/lib\/prototypes$/,
  /(^|\/)lib\/entry-numbers(\.d)?(\.mjs|\.json|\.mts)?$/,
  /^@\/app\/prototypes\//,
  /^\.\/prototypes\//,
];

function walk(dir, root) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)).replaceAll("\\", "/"));
}

function parse(root, file) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  return ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
}

const modifiers = (node) => (ts.canHaveModifiers(node) ? (ts.getModifiers(node) ?? []) : []);
const isExported = (node) => modifiers(node).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
const isDefault = (node) => modifiers(node).some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
const unwrap = (node) => {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
  return node;
};
const callName = (node) => {
  node = unwrap(node);
  if (node && ts.isAwaitExpression(node)) node = unwrap(node.expression);
  return node && ts.isCallExpression(node) && ts.isIdentifier(node.expression) ? node.expression.text : null;
};
const isFunction = (node) => node !== undefined && (ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node));

/**
 * Exported functions by export name ("default" for the default export),
 * other exported values, and exports that can't be checked here
 * (re-exports, `export *`, a default that isn't a local function).
 */
function exportsOf(sf) {
  const local = new Map();
  for (const statement of sf.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) local.set(statement.name.text, statement);
    if (ts.isVariableStatement(statement)) {
      for (const d of statement.declarationList.declarations) {
        if (ts.isIdentifier(d.name) && isFunction(unwrap(d.initializer))) local.set(d.name.text, unwrap(d.initializer));
      }
    }
  }
  const functions = new Map();
  const values = new Set();
  const unverifiable = [];
  for (const statement of sf.statements) {
    if (ts.isFunctionDeclaration(statement) && isExported(statement)) {
      functions.set(isDefault(statement) ? "default" : statement.name?.text, statement);
    } else if (ts.isVariableStatement(statement) && isExported(statement)) {
      for (const d of statement.declarationList.declarations) {
        if (!ts.isIdentifier(d.name)) continue;
        const init = unwrap(d.initializer);
        if (isFunction(init)) functions.set(d.name.text, init);
        else values.add(d.name.text);
      }
    } else if (ts.isExportAssignment(statement)) {
      const value = unwrap(statement.expression);
      if (isFunction(value)) functions.set("default", value);
      else if (ts.isIdentifier(value) && local.has(value.text)) functions.set("default", local.get(value.text));
      else unverifiable.push("default");
    } else if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly) continue;
      const named = statement.exportClause && ts.isNamedExports(statement.exportClause) ? statement.exportClause.elements : null;
      if (statement.moduleSpecifier || !named) {
        unverifiable.push(named ? named.map((e) => e.name.text).join(", ") : "*");
        continue;
      }
      for (const element of named) {
        if (element.isTypeOnly) continue;
        const target = (element.propertyName ?? element.name).text;
        if (local.has(target)) functions.set(element.name.text, local.get(target));
        else unverifiable.push(element.name.text);
      }
    }
  }
  return { functions, values, unverifiable };
}

/** Top-level statements of a function body, after any directive prologue. */
function statementsOf(fn) {
  if (!fn.body || !ts.isBlock(fn.body)) return [];
  const statements = [...fn.body.statements];
  while (statements.length > 0 && ts.isExpressionStatement(statements[0]) && ts.isStringLiteral(statements[0].expression)) statements.shift();
  return statements;
}

/** `await requireAccess();` */
const isRequireAccess = (statement) =>
  ts.isExpressionStatement(statement) && ts.isAwaitExpression(unwrap(statement.expression)) && callName(statement.expression) === "requireAccess";

/** `if (!(await hasAccess())) …` whose branch returns, throws or calls notFound(). */
function isHasAccessGuard(statement) {
  if (!ts.isIfStatement(statement)) return false;
  const condition = unwrap(statement.expression);
  if (!ts.isPrefixUnaryExpression(condition) || condition.operator !== ts.SyntaxKind.ExclamationToken) return false;
  const inner = unwrap(condition.operand);
  if (!ts.isAwaitExpression(inner) || callName(inner) !== "hasAccess") return false;
  const leaves = ts.isBlock(statement.thenStatement) ? [...statement.thenStatement.statements] : [statement.thenStatement];
  return leaves.some((s) => ts.isReturnStatement(s) || ts.isThrowStatement(s) || (ts.isExpressionStatement(s) && callName(s.expression) === "notFound"));
}

/** `const denied = await apiAccessDenied(); if (denied) return denied;` */
/**
 * `const denied = await <guard>(<arg>); if (denied) return denied;` as the
 * first two statements. With `withRequest`, the guard's only argument must
 * be the function's own first parameter (the request).
 */
function startsWithGuard(fn, guard, withRequest = false) {
  const [first, second] = statementsOf(fn);
  if (!first || !second || !ts.isVariableStatement(first)) return false;
  const [d] = first.declarationList.declarations;
  if (!d || !ts.isIdentifier(d.name) || !ts.isAwaitExpression(unwrap(d.initializer)) || callName(d.initializer) !== guard) return false;
  const call = unwrap(unwrap(d.initializer).expression);
  if (withRequest) {
    const param = fn.parameters?.[0]?.name;
    const [arg, ...rest] = call.arguments;
    if (!param || !ts.isIdentifier(param) || !arg || rest.length > 0 || !ts.isIdentifier(unwrap(arg)) || unwrap(arg).text !== param.text) return false;
  }
  const name = d.name.text;
  const test = unwrap(second.expression);
  if (!ts.isIfStatement(second) || !ts.isIdentifier(test) || test.text !== name) return false;
  const leaves = ts.isBlock(second.thenStatement) ? [...second.thenStatement.statements] : [second.thenStatement];
  return leaves.some((s) => ts.isReturnStatement(s) && s.expression !== undefined && ts.isIdentifier(unwrap(s.expression)) && unwrap(s.expression).text === name);
}

const startsWithApiGuard = (fn) => startsWithGuard(fn, "apiAccessDenied");
const startsWithWriteGuard = (fn) => startsWithGuard(fn, "apiWriteDenied", true);

/** An auth route file: nothing but `export { <handler> as POST } from "@/lib/access/auth-routes";`. */
function isAuthReExport(sf, handler) {
  if (sf.statements.length !== 1) return false;
  const [statement] = sf.statements;
  if (!ts.isExportDeclaration(statement) || statement.isTypeOnly || !statement.moduleSpecifier) return false;
  if (!ts.isStringLiteral(statement.moduleSpecifier) || statement.moduleSpecifier.text !== "@/lib/access/auth-routes") return false;
  const clause = statement.exportClause;
  if (!clause || !ts.isNamedExports(clause) || clause.elements.length !== 1) return false;
  const [element] = clause.elements;
  return element.name.text === "POST" && element.propertyName?.text === handler;
}

const startsWith = (fn, ...guards) => {
  const [first] = statementsOf(fn);
  return first !== undefined && guards.some((guard) => guard(first));
};

/** Does the function call `name(...)` anywhere (in code, not comments or strings)? */
function calls(node, name) {
  let found = false;
  const visit = (n) => {
    if (found) return;
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === name) found = true;
    else ts.forEachChild(n, visit);
  };
  visit(node);
  return found;
}

/** A first statement that calls `name`, alone or as a variable's value. */
function startsWithCall(fn, name) {
  const [first] = statementsOf(fn);
  if (!first) return false;
  if (ts.isExpressionStatement(first)) return callName(first.expression) === name;
  if (ts.isVariableStatement(first)) return first.declarationList.declarations.some((d) => callName(d.initializer) === name);
  return false;
}

/** Functions whose body starts with a "use server" directive (inline server actions). */
function inlineActions(sf) {
  const found = [];
  const visit = (node) => {
    if (isFunction(node) && node.body && ts.isBlock(node.body)) {
      const first = node.body.statements[0];
      if (first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === "use server") found.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

function hasFileDirective(sf, text) {
  for (const statement of sf.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression)) return false;
    if (statement.expression.text === text) return true;
  }
  return false;
}

const lineOf = (sf, node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

export function checkAccess(root = ROOT) {
  const problems = [];
  let checked = 0;

  const guardRendered = (file, exports, what) => {
    const fn = exports.functions.get("default");
    if (!fn) problems.push(`${file}: the default export must be a function defined in this file, so its check can be verified`);
    else if (!startsWith(fn, isRequireAccess)) problems.push(`${file}: the ${what} must start with \`await requireAccess();\``);
    if (exports.values.has("metadata")) problems.push(`${file}: use generateMetadata starting with \`await requireAccess();\`, not a metadata export (titles are private too)`);
    const meta = exports.functions.get("generateMetadata");
    if (meta && !startsWith(meta, isRequireAccess)) problems.push(`${file}: generateMetadata must start with \`await requireAccess();\``);
  };

  for (const file of walk(path.join(root, "app"), root)) {
    const base = path.posix.basename(file);
    const stem = base.replace(/\.[^.]+$/, "");
    const dir = path.posix.dirname(file);

    if (!CODE.test(base)) {
      // Static metadata files are served as they are; nothing can check
      // access for them. Only generic ones at the root of app/ are allowed.
      if (STATIC_METADATA.test(base) && dir !== "app") {
        problems.push(`${file}: a static metadata file below app/ can't check access; generate it from code that checks, or keep it generic at the root`);
      }
      continue;
    }
    // A not-found page answers unknown and private addresses alike, signed in
    // or not, so it is open: it must not read private data.
    if (stem === "not-found" || stem === "global-not-found") {
      checked++;
      const sf = parse(root, file);
      for (const statement of sf.statements) {
        if (ts.isImportDeclaration(statement) && PRIVATE_MODULES.some((re) => re.test(statement.moduleSpecifier.text))) {
          problems.push(`${file}:${lineOf(sf, statement)}: a not-found page is open, so it must not import private data (${statement.moduleSpecifier.text})`);
        }
      }
      if (exportsOf(sf).functions.has("generateMetadata")) problems.push(`${file}: a not-found page is open; keep its metadata static and generic`);
      continue;
    }
    const isPage = stem === "page";
    const isRoute = stem === "route";
    const isLayout = stem === "layout" || stem === "template";
    const isMetadataRoute = METADATA_ROUTES.has(stem.replace(/\d+$/, ""));
    if (!isPage && !isRoute && !isLayout && !isMetadataRoute) continue;
    checked++;
    const sf = parse(root, file);
    const exports = exportsOf(sf);
    if (exports.unverifiable.length > 0 && !OPEN[file]) {
      problems.push(`${file}: exports defined elsewhere (${exports.unverifiable.join("; ")}) can't be checked; define them in this file`);
    }

    if (file.startsWith("app/p/")) {
      if (!isPage) {
        problems.push(`${file}: app/p holds only generated public pages`);
        continue;
      }
      for (const name of ["default", "generateMetadata"]) {
        const fn = exports.functions.get(name);
        if (!fn || !startsWithCall(fn, "requirePublicPrototype")) {
          problems.push(`${file}: ${name === "default" ? "the page" : name} must start with requirePublicPrototype`);
        }
      }
      continue;
    }

    if (OPEN[file]) {
      if (AUTH_ROUTES[file]) {
        if (!isAuthReExport(sf, AUTH_ROUTES[file])) {
          problems.push(`${file}: must contain only \`export { ${AUTH_ROUTES[file]} as POST } from "@/lib/access/auth-routes";\``);
        }
        continue;
      }
      for (const name of [...exports.functions.keys(), ...exports.values]) {
        if (WRITE_METHODS.has(name)) problems.push(`${file}: an open file must not accept ${name}; changes need a session and Trail's own origin`);
      }
      if (file === "app/thumbnails/[file]/route.ts") {
        const get = exports.functions.get("GET");
        if (!get || !calls(get, "hasAccess")) problems.push(`${file}: GET must call hasAccess()`);
      }
      if (file === "app/layout.tsx") {
        for (const statement of sf.statements) {
          if (ts.isImportDeclaration(statement) && PRIVATE_MODULES.some((re) => re.test(statement.moduleSpecifier.text))) {
            problems.push(`${file}:${lineOf(sf, statement)}: the root layout is open, so it must not import private data (${statement.moduleSpecifier.text})`);
          }
        }
        if (exports.functions.has("generateMetadata")) problems.push(`${file}: the root layout is open; keep its metadata static and generic`);
      }
      continue;
    }

    if (isRoute) {
      for (const [name, fn] of exports.functions) {
        if (WRITE_METHODS.has(name)) {
          if (!startsWithWriteGuard(fn)) {
            problems.push(`${file}: ${name} changes state, so it must start with \`const denied = await apiWriteDenied(request); if (denied) return denied;\` (request: its first parameter; D-21)`);
          }
        } else if (HTTP_METHODS.has(name) && !startsWithApiGuard(fn)) {
          problems.push(`${file}: ${name} must start with \`const denied = await apiAccessDenied(); if (denied) return denied;\``);
        }
      }
      for (const name of exports.values) {
        if (HTTP_METHODS.has(name)) problems.push(`${file}: ${name} must be a function defined in this file, so its check can be verified`);
      }
    } else if (isPage) {
      guardRendered(file, exports, "page");
    } else if (isLayout) {
      guardRendered(file, exports, stem);
    } else {
      // Metadata routes are served at their own URLs: every exported
      // function (the handler, generateImageMetadata, generateSitemaps)
      // checks for itself.
      if (exports.functions.size === 0) problems.push(`${file}: must export its handler as a function defined in this file`);
      for (const [name, fn] of exports.functions) {
        if (!startsWith(fn, isRequireAccess, isHasAccessGuard)) {
          problems.push(`${file}: ${name === "default" ? "the default export" : name} must start with \`await requireAccess();\` or \`if (!(await hasAccess())) notFound();\``);
        }
      }
    }
  }

  // The sign-in routes' handlers check the origin before anything else (D-21).
  if (Object.keys(AUTH_ROUTES).some((file) => fs.existsSync(path.join(root, file)))) {
    checked++;
    if (!fs.existsSync(path.join(root, AUTH_MODULE))) {
      problems.push(`${AUTH_MODULE}: missing, but the sign-in routes re-export from it`);
    } else {
      const sf = parse(root, AUTH_MODULE);
      const { functions } = exportsOf(sf);
      for (const handler of Object.values(AUTH_ROUTES)) {
        const fn = functions.get(handler);
        if (!fn || !startsWithGuard(fn, "authWriteDenied", true)) {
          problems.push(`${AUTH_MODULE}: ${handler} must start with \`const denied = await authWriteDenied(request); if (denied) return denied;\` (D-21)`);
        }
      }
    }
  }

  // Server actions can be called through any page that renders them, so each
  // checks for itself, wherever it is written.
  const sources = ["app", "components", "lib"]
    .flatMap((dir) => walk(path.join(root, dir), root))
    .filter((file) => CODE.test(file) && !/\.d\.m?ts$/.test(file));
  for (const file of sources) {
    if (!fs.readFileSync(path.join(root, file), "utf8").includes("use server")) continue;
    const sf = parse(root, file);
    if (hasFileDirective(sf, "use server")) {
      checked++;
      const exports = exportsOf(sf);
      if (exports.unverifiable.length > 0) problems.push(`${file}: server actions defined elsewhere (${exports.unverifiable.join("; ")}) can't be checked`);
      for (const [name, fn] of exports.functions) {
        if (!startsWith(fn, isRequireAccess)) problems.push(`${file}: server action ${name} must start with \`await requireAccess();\``);
      }
    }
    for (const fn of inlineActions(sf)) {
      checked++;
      if (!startsWith(fn, isRequireAccess)) problems.push(`${file}:${lineOf(sf, fn)}: an inline server action must start with \`await requireAccess();\` after "use server"`);
    }
  }
  return { checked, problems };
}

if (process.argv[1]?.endsWith("check-access.mjs")) {
  const { checked, problems } = checkAccess();
  if (problems.length > 0) {
    console.error(`Access check failed:\n${problems.map((p) => `  ✗ ${p}`).join("\n")}`);
    process.exit(1);
  }
  console.log(`Access check: ${checked} server entry points, each checks access (or is open by design).`);
}
