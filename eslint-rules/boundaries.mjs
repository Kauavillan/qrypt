import path from "node:path";

const toPosix = (file) => file.split(path.sep).join("/");

/** Caminho do alvo dentro do projeto, ou o próprio nome quando é um pacote. */
function resolve(specifier, filename, root) {
  if (specifier.startsWith("@/"))
    return { local: path.posix.normalize(`src/${specifier.slice(2)}`) };
  if (!specifier.startsWith(".")) return { pkg: specifier };
  const absolute = path.resolve(path.dirname(filename), specifier);
  return { local: toPosix(path.relative(root, absolute)) };
}

function locate(file) {
  const match = /^src\/server\/modules\/([^/]+)(?:\/(.*))?$/.exec(file);
  return {
    module: match?.[1],
    inside: match?.[2] ?? "",
    layer: /(?:^|\/)(domain|application|infra)(?:\/|$)/.exec(
      match?.[2] ?? "",
    )?.[1],
  };
}

const isPublicApi = (inside) => /^(index(\.ts)?)?$/.test(inside);

const DOMAIN_PACKAGES = new Set([
  "server-only",
  "zod",
  "tldts",
  "node:crypto",
]);
const APPLICATION_FORBIDDEN =
  /^((next|react|react-dom|drizzle-orm)(\/|$)|@neondatabase\/)/;

const isTest = (file) => /\.test\.tsx?$/.test(file);

// Só um caso de uso grava: uma rota com o banco na mão pularia as regras.
const DATABASE_PACKAGES = /^((drizzle-orm)(\/|$)|@neondatabase\/)/;
const NO_DATABASE =
  "Rotas e interface não acessam o banco: chamem um caso de uso.";
const isRouteOrUi = (file) =>
  !isTest(file) && /^src\/(app|features)\//.test(file);

const SCHEMA = /^src\/server\/shared\/db\/schema(?:\/([^/.]+))?/;
const MODULES_WITH_TABLES = new Set([
  "iam",
  "threat-intel",
  "issuance",
  "verification",
]);

/** Cada módulo importa só o arquivo com as próprias tabelas. */
function tableViolation(from, source, target) {
  const schema = SCHEMA.exec(target);
  if (!schema || from.startsWith("src/server/shared/db/") || isTest(from))
    return null;
  const owner = schema[1];
  // Tabelas transversais são acessadas só por funções de shared/.
  if (owner === "shared" && from.startsWith("src/server/shared/")) return null;
  if (MODULES_WITH_TABLES.has(owner) && owner === source.module) return null;
  return "Um módulo só importa as próprias tabelas.";
}

function violation(from, target, typeOnly) {
  const source = locate(from);
  // Testes montam o cenário com qualquer camada, mas respeitam os módulos.
  if (isTest(from)) source.layer = undefined;

  if (target.pkg) {
    if (isRouteOrUi(from) && DATABASE_PACKAGES.test(target.pkg))
      return NO_DATABASE;
    if (source.layer === "domain" && !DOMAIN_PACKAGES.has(target.pkg))
      return "domain/ não importa frameworks, ORM nem rede.";
    if (
      source.layer === "application" &&
      APPLICATION_FORBIDDEN.test(target.pkg)
    )
      return "application/ não importa framework nem banco: use uma porta.";
    return null;
  }

  const to = locate(target.local);

  const tables = tableViolation(from, source, target.local);
  if (tables) return tables;
  if (isRouteOrUi(from) && /^src\/server\/shared\/db(\/|$)/.test(target.local))
    return NO_DATABASE;
  if (
    (source.layer === "domain" || source.layer === "application") &&
    /^src\/server\/shared\/db(\/|$)/.test(target.local)
  )
    return "domain/ e application/ não acessam o banco: use uma porta.";

  if (to.module && to.module !== source.module && !isPublicApi(to.inside))
    return `Use o módulo "${to.module}" somente pelo index.ts.`;
  if (source.module === "threat-intel" && to.module && to.module !== source.module)
    return "threat-intel só devolve vereditos e não depende de outros módulos.";
  // Os estados são constantes puras; o resto só entra como tipo.
  const sharedType =
    /^src\/server\/shared\/states(\.ts)?$/.test(target.local) ||
    (typeOnly &&
      (/^src\/server\/shared\/clock(\.ts)?$/.test(target.local) ||
        (to.module && isPublicApi(to.inside))));
  if (
    source.layer === "domain" &&
    !sharedType &&
    !(to.module === source.module && to.layer === "domain")
  )
    return "domain/ só importa o domain/ do próprio módulo.";
  if (source.layer === "application") {
    if (to.layer === "infra")
      return "application/ não importa infra/: use uma porta.";
    if (/^src\/server\/shared\/env(\.ts)?$/.test(target.local))
      return "application/ não lê variáveis de ambiente.";
  }
  if (
    from.startsWith("src/server/") &&
    /^src\/(app|features|components)\//.test(target.local)
  )
    return "server/ não depende da interface.";
  if (
    from.startsWith("src/server/shared/") &&
    /^src\/server\/(modules|jobs)(\/|$)/.test(target.local)
  )
    return "shared/ não depende de módulos nem de rotinas.";
  if (
    from.startsWith("src/components/") &&
    target.local.startsWith("src/server/")
  )
    return "Componentes de interface não dependem do servidor.";
  return null;
}

/** Fronteiras entre módulos e camadas, conferidas pelo caminho já resolvido. */
const boundaries = {
  meta: { type: "problem", schema: [] },
  create(context) {
    const root = context.cwd;
    const from = toPosix(path.relative(root, context.filename));

    const literalValue = (node) => {
      if (node?.type === "TemplateLiteral" && node.expressions.length === 0)
        return node.quasis[0].value.cooked;
      return node?.value;
    };

    const check = (node, typeOnly = false) => {
      const specifier = literalValue(node);
      if (typeof specifier !== "string") return;
      const target = resolve(specifier, context.filename, root);
      const message = violation(from, target, typeOnly);
      if (message) context.report({ node, message });
    };

    return {
      ImportDeclaration: (node) =>
        check(node.source, node.importKind === "type"),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => check(node.source ?? node.argument?.literal),
    };
  },
};

export default boundaries;
