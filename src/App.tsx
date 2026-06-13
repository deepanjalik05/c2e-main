import { useState, useEffect, useRef } from 'react';
import { parseCDeclaration } from './lib/parser';
import { translate, type ExplToken } from './lib/translator';

const EXAMPLES = [
  "char *const (*(*foo)(const int *[]))[3]",
  "int *a[10]",
  "int (*a)[10]",
  "void (*signal(int sig, void (*func)(int)))(int)",
  "const char *(*(*volatile x[10])(int))[5]",
  "int (*(*f)(int *, char *))[10]",
];

// Resolve inline color from token type
function getTokenColor(type: ExplToken['type']): string {
  switch (type) {
    case 'keyword':   return '#4FD1C5'; // cyan/teal — pointer, function, returns
    case 'identifier': return '#F87171'; // soft red — variable names
    case 'number':    return '#FACC15'; // yellow
    case 'structure': return '#E5E5E5'; // normal white text
    case 'error':     return '#F87171'; // red for errors
    default:          return '#E5E5E5';
  }
}

// Determine if a token's text is a base type (int, char, void...) to apply blue
const BASE_TYPES = new Set(['int', 'char', 'void', 'float', 'double', 'short', 'long', 'signed', 'unsigned', 'struct', 'union', 'enum']);

function TokenSpan({ token }: { token: ExplToken }) {
  // Base types get blue (#60A5FA), everything else uses normal color logic
  const isBaseType = token.type === 'keyword' && BASE_TYPES.has(token.text.trim());
  const isStructuralKeyword = token.type === 'keyword' && !BASE_TYPES.has(token.text.trim());

  let color: string;
  if (isBaseType) {
    color = '#60A5FA'; // blue for types
  } else if (isStructuralKeyword) {
    color = '#4FD1C5'; // cyan for pointer, function, array, etc.
  } else {
    color = getTokenColor(token.type);
  }

  return (
    <span style={{ color }}>
      {token.text}
    </span>
  );
}

export default function App() {
  const [input, setInput] = useState<string>('char *const (*(*foo)(const int *[]))[3]');
  const [tokens, setTokens] = useState<ExplToken[]>([]);
  const [showExamples, setShowExamples] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const decl = parseCDeclaration(input.trim());
    setTokens(translate(decl));
  }, [input]);

  // Focus input on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      width: '100vw',
      backgroundColor: '#0D0D0D',
      fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
      overflow: 'hidden',
    }}>
      {/* Main split panels */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* ── LEFT PANEL: Input ── */}
        <div style={{
          flex: 1,
          backgroundColor: '#1A1A1A',
          display: 'flex',
          flexDirection: 'column',
          padding: '20px 24px',
          overflow: 'hidden',
          position: 'relative',
        }}>
          {/* Label row */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '20px',
          }}>
            <span style={{
              fontSize: '13px',
              fontWeight: 600,
              letterSpacing: '0.18em',
              color: '#888888',
              textTransform: 'uppercase',
            }}>
              Input
            </span>

            {/* Examples dropdown trigger */}
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setShowExamples(v => !v)}
                style={{
                  fontSize: '12px',
                  color: '#555555',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  letterSpacing: '0.08em',
                  padding: '2px 6px',
                  fontFamily: 'inherit',
                }}
                onMouseEnter={e => (e.currentTarget.style.color = '#888888')}
                onMouseLeave={e => (e.currentTarget.style.color = '#555555')}
              >
                examples ↓
              </button>

              {showExamples && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: '6px',
                  backgroundColor: '#222222',
                  border: '1px solid #2A2A2A',
                  borderRadius: '4px',
                  zIndex: 50,
                  minWidth: '320px',
                  overflow: 'hidden',
                }}>
                  {EXAMPLES.map((ex, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        setInput(ex);
                        setShowExamples(false);
                        textareaRef.current?.focus();
                      }}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '8px 14px',
                        fontSize: '11px',
                        color: '#888888',
                        background: 'none',
                        border: 'none',
                        borderBottom: i < EXAMPLES.length - 1 ? '1px solid #2A2A2A' : 'none',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        wordBreak: 'break-all',
                        lineHeight: 1.5,
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.backgroundColor = '#2A2A2A';
                        e.currentTarget.style.color = '#E5E5E5';
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.backgroundColor = 'transparent';
                        e.currentTarget.style.color = '#888888';
                      }}
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            spellCheck={false}
            placeholder="Enter C declaration…"
            style={{
              flex: 1,
              backgroundColor: 'transparent',
              border: 'none',
              outline: 'none',
              resize: 'none',
              color: '#E5E5E5',
              fontSize: '16px',
              lineHeight: '1.75',
              fontFamily: 'inherit',
              caretColor: '#4FD1C5',
              padding: 0,
              overflowY: 'auto',
            }}
          />

          {/* Floating credit — no strip */}
          <span style={{
            fontSize: '10px',
            color: '#666666',
            letterSpacing: '0.05em',
            paddingTop: '10px',
            userSelect: 'none',
          }}>
            Written in TS by Ansh
          </span>
        </div>

        {/* ── DIVIDER ── */}
        <div style={{
          width: '1px',
          backgroundColor: '#2A2A2A',
          flexShrink: 0,
        }} />

        {/* ── RIGHT PANEL: Explanation ── */}
        <div style={{
          flex: 1,
          backgroundColor: '#111111',
          display: 'flex',
          flexDirection: 'column',
          padding: '20px 24px',
          overflow: 'hidden',
        }}>
          {/* Label */}
          <span style={{
            fontSize: '13px',
            fontWeight: 600,
            letterSpacing: '0.18em',
            color: '#888888',
            textTransform: 'uppercase',
            marginBottom: '20px',
            display: 'block',
          }}>
            Explanation
          </span>

          {/* Output */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            fontSize: '15px',
            lineHeight: '1.9',
            color: '#E5E5E5',
            wordBreak: 'break-word',
          }}>
            {tokens.length === 0 && !input.trim() ? (
              <span style={{ color: '#444444', fontStyle: 'italic' }}>
                Awaiting input…
              </span>
            ) : (
              <span>
                {tokens.map((token, i) => (
                  <TokenSpan key={i} token={token} />
                ))}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── FOOTER (no strip) ── */}
    </div>
  );
}
