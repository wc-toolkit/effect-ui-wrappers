const PRIMITIVE_SCHEMAS: Record<string, string> = {
  string: "Schema.String",
  number: "Schema.Number",
  boolean: "Schema.Boolean",
  bigint: "Schema.BigInt",
  null: "Schema.Null",
  undefined: "Schema.Undefined",
};

const UNKNOWN_SCHEMAS = new Set(["any", "unknown", "object", "never", "symbol"]);

const STRING_LITERAL = /^(['"])([\s\S]*)\1$/;
const NUMBER_LITERAL = /^-?\d+(\.\d+)?$/;
const OBJECT_MEMBER = /^(['"]?)([\w$-]+)\1(\?)?\s*:\s*([\s\S]+)$/;

export function typeToSchema(text?: string): string {
  const type = text?.trim();
  if (!type) return "Schema.Unknown";
  return parseType(type);
}

/** The Schema for a custom event's `detail`, read from the CEM event type. */
export function eventDetailToSchema(type?: string): string {
  const eventType = type?.trim();
  if (!eventType || eventType === "Event" || eventType === "CustomEvent") {
    return "Schema.Struct({})";
  }

  const generic = /^CustomEvent<([\s\S]+)>$/.exec(eventType);
  if (generic) return typeToSchema(generic[1]);

  if (eventType.startsWith("{")) return typeToSchema(eventType);

  return "Schema.Unknown";
}

export function isIdentifier(name: string): boolean {
  return /^[A-Za-z_$][\w$]*$/.test(name);
}

function parseType(type: string): string {
  const members = splitTopLevel(type, "|");
  if (members.length > 1) return parseUnion(members);
  return parseMember(type);
}

function parseUnion(members: string[]): string {
  const trimmed = members.map((member) => member.trim());
  const nullable = trimmed.includes("null");
  const rest = trimmed.filter((member) => member !== "null" && member !== "undefined");

  if (rest.length === 0) return nullable ? "Schema.Null" : "Schema.Undefined";

  if (rest.every(isLiteral)) {
    const literals = `Schema.Literals([${rest.map(parseLiteral).join(", ")}])`;
    return nullable ? `Schema.NullOr(${literals})` : literals;
  }

  const inner =
    rest.length === 1
      ? parseMember(rest[0])
      : `Schema.Union([${rest.map(parseMember).join(", ")}])`;
  return nullable ? `Schema.NullOr(${inner})` : inner;
}

function parseMember(type: string): string {
  const member = type.trim();

  if (member in PRIMITIVE_SCHEMAS) return PRIMITIVE_SCHEMAS[member];
  if (UNKNOWN_SCHEMAS.has(member)) return "Schema.Unknown";
  if (isLiteral(member)) return `Schema.Literal(${parseLiteral(member)})`;

  if (member.startsWith("(") && member.endsWith(")") && isWrapped(member)) {
    return parseType(member.slice(1, -1));
  }

  if (member.endsWith("[]")) {
    return `Schema.Array(${parseMember(member.slice(0, -2))})`;
  }

  const generic = /^Array<([\s\S]+)>$/.exec(member);
  if (generic) return `Schema.Array(${parseType(generic[1])})`;

  if (member.startsWith("{") && member.endsWith("}")) {
    return parseObject(member.slice(1, -1));
  }

  return "Schema.Unknown";
}

function parseObject(body: string): string {
  const fields: string[] = [];

  for (const item of splitTopLevel(body, ";", ",")) {
    const member = item.trim();
    if (!member) continue;

    const match = OBJECT_MEMBER.exec(member);
    if (!match) return "Schema.Unknown";

    const [, , key, optional, value] = match;
    const schema = optional
      ? `Schema.optional(${parseType(value)})`
      : parseType(value);
    fields.push(`${isIdentifier(key) ? key : JSON.stringify(key)}: ${schema}`);
  }

  return `Schema.Struct({ ${fields.join(", ")} })`;
}

function isLiteral(member: string): boolean {
  return (
    STRING_LITERAL.test(member) ||
    NUMBER_LITERAL.test(member) ||
    member === "true" ||
    member === "false"
  );
}

function parseLiteral(member: string): string {
  const string = STRING_LITERAL.exec(member);
  if (string) return JSON.stringify(string[2]);
  return member;
}

function isWrapped(member: string): boolean {
  let depth = 0;
  for (let index = 0; index < member.length; index++) {
    if (member[index] === "(") depth++;
    if (member[index] === ")") depth--;
    if (depth === 0 && index < member.length - 1) return false;
  }
  return true;
}

function splitTopLevel(text: string, ...separators: string[]): string[] {
  const parts: string[] = [];
  const stack: string[] = [];
  let current = "";

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    const isArrow = char === ">" && text[index - 1] === "=";

    if (!isArrow && "([{<".includes(char)) stack.push(char);
    if (!isArrow && ")]}>".includes(char)) stack.pop();

    if (stack.length === 0 && separators.includes(char)) {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  parts.push(current);
  return parts;
}
