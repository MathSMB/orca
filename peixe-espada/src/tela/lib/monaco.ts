import * as monaco from 'monaco-editor'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import CssWorker from 'monaco-editor/language/css/css.worker?worker'
import HtmlWorker from 'monaco-editor/language/html/html.worker?worker'
import JsonWorker from 'monaco-editor/language/json/json.worker?worker'
import TsWorker from 'monaco-editor/language/typescript/ts.worker?worker'

self.MonacoEnvironment = {
  getWorker(_id, linguagem) {
    switch (linguagem) {
      case 'json':
        return new JsonWorker()
      case 'css':
      case 'scss':
      case 'less':
        return new CssWorker()
      case 'html':
        return new HtmlWorker()
      case 'typescript':
      case 'javascript':
        return new TsWorker()
      default:
        return new EditorWorker()
    }
  }
}

// O editor não conhece as dependências do projeto; conferir tipos daria erro falso em toda parte.
for (const linguagem of [
  monaco.typescript.typescriptDefaults,
  monaco.typescript.javascriptDefaults
]) {
  linguagem.setDiagnosticsOptions({ noSemanticValidation: true, noSuggestionDiagnostics: true })
  linguagem.setCompilerOptions({
    ...linguagem.getCompilerOptions(),
    jsx: monaco.typescript.JsxEmit.Preserve,
    allowNonTsExtensions: true
  })
}

monaco.editor.defineTheme('peixe-escuro', {
  base: 'vs-dark',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': '#0a0a0a',
    'editorGutter.background': '#0a0a0a',
    'editor.lineHighlightBackground': '#ffffff0a',
    'editor.lineHighlightBorder': '#00000000',
    'editorLineNumber.foreground': '#6b6b6b',
    'editorLineNumber.activeForeground': '#d0d0d0',
    'editorWidget.background': '#1f1f1f',
    'editorWidget.border': '#ffffff17',
    'diffEditor.insertedLineBackground': '#81b88b1c',
    'diffEditor.insertedTextBackground': '#81b88b38',
    'diffEditor.removedLineBackground': '#e08f8f1c',
    'diffEditor.removedTextBackground': '#e08f8f38',
    focusBorder: '#00000000'
  }
})
monaco.editor.defineTheme('peixe-claro', {
  base: 'vs',
  inherit: true,
  rules: [],
  colors: {
    'editor.background': '#ffffff',
    'editor.lineHighlightBackground': '#00000008',
    'editor.lineHighlightBorder': '#00000000',
    'editorLineNumber.foreground': '#8a8a8a',
    'editorWidget.background': '#ffffff',
    'editorWidget.border': '#e5e5e5',
    'diffEditor.insertedLineBackground': '#587c0c17',
    'diffEditor.insertedTextBackground': '#587c0c30',
    'diffEditor.removedLineBackground': '#ad070712',
    'diffEditor.removedTextBackground': '#ad070728',
    focusBorder: '#00000000'
  }
})

const noEscuro = matchMedia('(prefers-color-scheme: dark)')
const pintar = () => monaco.editor.setTheme(noEscuro.matches ? 'peixe-escuro' : 'peixe-claro')
noEscuro.addEventListener('change', pintar)
pintar()

export { monaco }
