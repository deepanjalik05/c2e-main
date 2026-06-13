import type { Decl, TypeNode } from './parser';

export type ExplToken = {
  text: string;
  type: 'identifier' | 'keyword' | 'structure' | 'number' | 'error';
};

export function translate(decl: Decl | null): ExplToken[] {
  if (!decl) return [];
  if (decl.typeNode.type === 'Error') {
    return [{ text: `Error: ${decl.typeNode.message}`, type: 'error' }];
  }

  const tokens: ExplToken[] = [];
  
  if (decl.name) {
    tokens.push({ text: decl.name, type: 'identifier' });
    tokens.push({ text: ' is a ', type: 'structure' });
  } else {
    tokens.push({ text: 'declare ', type: 'structure' });
  }

  return tokens.concat(translateType(decl.typeNode));
}

function translateType(node: TypeNode): ExplToken[] {
  const tokens: ExplToken[] = [];
  switch (node.type) {
    case 'Base':
      if (node.isConst) {
        tokens.push({ text: 'const ', type: 'keyword' });
      }
      if (node.isVolatile) {
        tokens.push({ text: 'volatile ', type: 'keyword' });
      }
      tokens.push({ text: node.name, type: 'keyword' });
      break;

    case 'Pointer':
      if (node.isConst) {
        tokens.push({ text: 'const ', type: 'keyword' });
      }
      if (node.isVolatile) {
        tokens.push({ text: 'volatile ', type: 'keyword' });
      }
      tokens.push({ text: 'pointer', type: 'keyword' });
      tokens.push({ text: ' to ', type: 'structure' });
      tokens.push(...translateType(node.pointsTo));
      break;

    case 'Array':
      tokens.push({ text: 'array', type: 'keyword' });
      if (node.size) {
        tokens.push({ text: ' of ', type: 'structure' });
        tokens.push({ text: node.size, type: 'number' });
        tokens.push({ text: ' ', type: 'structure' });
      } else {
        tokens.push({ text: ' of ', type: 'structure' });
      }
      tokens.push(...translateType(node.arrayOf));
      // Pluralize the last base type slightly if it makes sense? 
      // cdecl doesn't usually pluralize beyond just saying "array of N ints"
      break;

    case 'Function':
      tokens.push({ text: 'function', type: 'keyword' });
      tokens.push({ text: ' taking (', type: 'structure' });
      if (node.params.length === 0) {
          // empty
      } else {
        node.params.forEach((param, i) => {
          if (param.name) {
            tokens.push({ text: param.name, type: 'identifier' });
            tokens.push({ text: ' as ', type: 'structure' });
          }
          tokens.push(...translateType(param.typeNode));
          if (i < node.params.length - 1) {
            tokens.push({ text: ', ', type: 'structure' });
          }
        });
      }
      tokens.push({ text: ') returning ', type: 'structure' });
      tokens.push(...translateType(node.returns));
      break;
      
    case 'Error':
      tokens.push({ text: node.message, type: 'error' });
      break;
  }
  return tokens;
}
