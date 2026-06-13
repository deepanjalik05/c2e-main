// AST Typedefs

export type TypeNode =
  | { type: 'Base'; name: string; isConst: boolean; isVolatile: boolean }
  | { type: 'Pointer'; isConst: boolean; isVolatile: boolean; pointsTo: TypeNode }
  | { type: 'Array'; size: string | null; arrayOf: TypeNode }
  | { type: 'Function'; params: Decl[]; returns: TypeNode }
  | { type: 'Error'; message: string };

export type Decl = {
  name?: string;
  typeNode: TypeNode;
};

// Lexer / Tokenizer

export type TokenType =
  | 'IDENTIFIER'
  | 'KEYWORD' // const, volatile, int, char, void, etc.
  | 'NUMBER'
  | 'STAR' // *
  | 'LPAREN' // (
  | 'RPAREN' // )
  | 'LBRACKET' // [
  | 'RBRACKET' // ]
  | 'COMMA' // ,
  | 'SEMICOLON' // ;
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  start: number;
}

const keywords = new Set([
  'const', 'volatile', 'int', 'char', 'void', 'float', 'double', 'short', 'long', 'signed', 'unsigned', 'struct', 'union', 'enum'
]);

export function tokenize(input: string): Token[] {
  let pos = 0;
  const tokens: Token[] = [];

  while (pos < input.length) {
    let char = input[pos];

    if (/\s/.test(char)) {
      pos++;
      continue;
    }

    if (/[a-zA-Z_]/.test(char)) {
      let start = pos;
      let value = '';
      while (pos < input.length && /[a-zA-Z0-9_]/.test(input[pos])) {
        value += input[pos];
        pos++;
      }
      if (keywords.has(value)) {
        tokens.push({ type: 'KEYWORD', value, start });
      } else {
        tokens.push({ type: 'IDENTIFIER', value, start });
      }
      continue;
    }

    if (/[0-9]/.test(char)) {
      let start = pos;
      let value = '';
      while (pos < input.length && /[0-9]/.test(input[pos])) {
        value += input[pos];
        pos++;
      }
      tokens.push({ type: 'NUMBER', value, start });
      continue;
    }

    const start = pos;
    switch (char) {
      case '*':
        tokens.push({ type: 'STAR', value: '*', start }); break;
      case '(':
        tokens.push({ type: 'LPAREN', value: '(', start }); break;
      case ')':
        tokens.push({ type: 'RPAREN', value: ')', start }); break;
      case '[':
        tokens.push({ type: 'LBRACKET', value: '[', start }); break;
      case ']':
        tokens.push({ type: 'RBRACKET', value: ']', start }); break;
      case ',':
        tokens.push({ type: 'COMMA', value: ',', start }); break;
      case ';':
        tokens.push({ type: 'SEMICOLON', value: ';', start }); break;
      default:
        // Ignore or handle unknown
        break;
    }
    pos++;
  }

  tokens.push({ type: 'EOF', value: '', start: pos });
  return tokens;
}

// Parser

type TypeModifier = (t: TypeNode) => TypeNode;

class Parser {
  private pos = 0;
  private tokens: Token[];

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.pos] || { type: 'EOF', value: '', start: -1 };
  }

  private advance(): Token {
    const t = this.peek();
    if (t.type !== 'EOF') this.pos++;
    return t;
  }

  private match(type: TokenType): boolean {
    if (this.peek().type === type) {
      this.advance();
      return true;
    }
    return false;
  }

  private expect(type: TokenType): Token {
    const t = this.peek();
    if (t.type === type) {
      return this.advance();
    }
    throw new Error(`Expected ${type} but got ${t.type} '${t.value}'`);
  }

  public parse(): Decl {
    // Top level might be `int *a;` or `char *a`
    const { baseType } = this.parseBaseType();
    
    // Check if what follows is empty (e.g. just a type, like `int`)
    if (this.peek().type === 'EOF' || this.peek().type === 'SEMICOLON') {
      return { typeNode: baseType }; 
    }

    const { name, modify } = this.parseDeclarator();
    
    return { name, typeNode: modify(baseType) };
  }

  private parseBaseType(): { baseType: TypeNode } {
    let isConst = false;
    let isVolatile = false;
    let typeNameParts: string[] = [];
    
    // Read all keywords that are part of the base type
    while (this.peek().type === 'KEYWORD' || this.peek().type === 'IDENTIFIER') {
      const val = this.peek().value;
      if (val === 'const') {
        isConst = true;
        this.advance();
      } else if (val === 'volatile') {
        isVolatile = true;
        this.advance();
      } else if (keywords.has(val)) { // It's a type keyword
        typeNameParts.push(val);
        this.advance();
      } else if (typeNameParts.length === 0) { // e.g. custom typdef struct IDENTIFIER
        typeNameParts.push(val);
        this.advance();
      } else {
        break;
      }
    }

    if (typeNameParts.length === 0) {
      // Default to int if no type specifier but we saw const/volatile (C89 feature, often useful)
      typeNameParts = ['int'];
    }

    return {
      baseType: { type: 'Base', name: typeNameParts.join(' '), isConst, isVolatile }
    };
  }

  private parseDeclarator(): { name?: string, modify: TypeModifier } {
    // Parse pointers
    const ptrs: { isConst: boolean; isVolatile: boolean }[] = [];
    while (this.match('STAR')) {
      let isConst = false;
      let isVolatile = false;
      while (this.peek().type === 'KEYWORD') {
        const p = this.peek().value;
        if (p === 'const') { isConst = true; this.advance(); }
        else if (p === 'volatile') { isVolatile = true; this.advance(); }
        else break;
      }
      ptrs.push({ isConst, isVolatile });
    }

    const direct = this.parseDirectDeclarator();

    // The modifiers should apply pointers first (closest to base), then the direct declarator suffixes
    // For example: `*a[10]` -> Array(Pointer(Base))
    // So the modify function should be:
    const modify: TypeModifier = (t: TypeNode) => {
      let inner = t;
      // apply pointers in reverse order to build from right to left conceptually
      for (let i = ptrs.length - 1; i >= 0; i--) {
        const ptr = ptrs[i];
        inner = { type: 'Pointer', isConst: ptr.isConst, isVolatile: ptr.isVolatile, pointsTo: inner };
      }
      return direct.modify(inner);
    };

    return { name: direct.name, modify };
  }

  private parseDirectDeclarator(): { name?: string, modify: TypeModifier } {
    let name: string | undefined;
    let modify: TypeModifier = (t) => t;

    if (this.match('LPAREN')) {
      const inner = this.parseDeclarator();
      this.expect('RPAREN');
      name = inner.name;
      modify = inner.modify;
    } else if (this.peek().type === 'IDENTIFIER') {
      name = this.advance().value;
    }

    // Now parse suffixes: arrays [] and functions ()
    const suffixes: ({ type: 'Array', size: string | null } | { type: 'Function', params: Decl[] })[] = [];

    while (this.peek().type === 'LBRACKET' || this.peek().type === 'LPAREN') {
      if (this.match('LBRACKET')) {
        let size = null;
        if (this.peek().type === 'NUMBER' || this.peek().type === 'IDENTIFIER') {
          size = this.advance().value;
        }
        this.expect('RBRACKET');
        suffixes.push({ type: 'Array', size });
      } else if (this.match('LPAREN')) {
        const params: Decl[] = [];
        if (this.peek().type !== 'RPAREN') {
          // Parse parameters
          do {
            if (this.peek().type === 'EOF') break;
            
            // void parameter case
            if (this.peek().value === 'void' && this.tokens[this.pos + 1]?.type === 'RPAREN' && params.length === 0) {
                this.advance();
                break;
            }

            const paramDecl = this.parse();
            params.push(paramDecl);
          } while (this.match('COMMA'));
        }
        this.expect('RPAREN');
        suffixes.push({ type: 'Function', params });
      }
    }

    const finalModify: TypeModifier = (base: TypeNode) => {
      let result = base;
      for (const suffix of suffixes) {
        if (suffix.type === 'Array') {
          result = { type: 'Array', size: suffix.size, arrayOf: result };
        } else if (suffix.type === 'Function') {
          result = { type: 'Function', params: suffix.params, returns: result };
        }
      }
      return modify(result);
    };

    return { name, modify: finalModify };
  }
}

export function parseCDeclaration(input: string): Decl | null {
  if (!input.trim()) return null;
  const tokens = tokenize(input);
  const parser = new Parser(tokens);
  try {
    return parser.parse();
  } catch (e) {
    if (e instanceof Error) {
        return { typeNode: { type: 'Error', message: e.message } };
    }
    return { typeNode: { type: 'Error', message: 'Unknown parsing error' } };
  }
}
