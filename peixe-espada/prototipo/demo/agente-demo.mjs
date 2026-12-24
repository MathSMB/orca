// Agente simulado: não usa IA. Aplica mudanças prontas para mostrar as camadas sem gastar limite.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as esperar } from 'node:timers/promises'

const pedido = process.argv.at(-1).toLowerCase()
const trocar = (arquivo, de, para) => {
  const antes = readFileSync(arquivo, 'utf8')
  if (!antes.includes(de)) return console.log(`Não achei onde mudar em ${arquivo}.`)
  writeFileSync(arquivo, antes.replace(de, para))
  console.log(`→ ${arquivo}`)
}

const RECEITAS = [
  [/direita|alinh/, 'Alinhei o botão à direita.', () => trocar('carrinho.css', 'text-align: left', 'text-align: right')],
  [/carrinho/, 'O carrinho está na lateral, com total e botão de finalizar.', () => {
    trocar('index.html', '  <!-- lateral -->', '  <!-- lateral -->\n  <aside class="carrinho">\n    <h2>Seu carrinho</h2>\n    <p id="itens">Clique em um produto para adicionar.</p>\n    <div class="fim"><button class="finalizar">Finalizar compra</button></div>\n  </aside>')
    trocar('index.html', '<link rel="stylesheet" href="estilo.css">', '<link rel="stylesheet" href="estilo.css">\n  <link rel="stylesheet" href="carrinho.css">')
    writeFileSync('carrinho.css', '.carrinho { margin: 0 40px 24px; padding: 18px 22px; background: #fff; border-left: 6px solid #e4572e; border-radius: 12px; }\n.carrinho h2 { margin: 0 0 6px; }\n.carrinho .fim { text-align: left; }\n.finalizar { background: #e4572e; color: #fff; border: 0; padding: 11px 20px; border-radius: 8px; font-size: 16px; }\n')
    appendFileSync('app.js', "\nlet total = 0\nvitrine.addEventListener('click', (e) => {\n  const cartao = e.target.closest('.produto')\n  if (!cartao) return\n  total += Number(cartao.querySelector('span').textContent.replace(/\\D/g, ''))\n  document.getElementById('itens').textContent = `Total: R$ ${total}`\n})\n")
  }],
  [/busca/, 'A busca filtra os produtos enquanto você digita.', () => {
    trocar('index.html', '  <!-- ferramentas -->', '  <!-- ferramentas -->\n  <div class="busca"><input id="busca" placeholder="Buscar na loja"></div>\n  <script type="module" src="busca.js"></script>')
    writeFileSync('busca.js', "document.getElementById('busca').addEventListener('input', (e) => {\n  const termo = e.target.value.toLowerCase()\n  for (const p of document.querySelectorAll('.produto')) p.hidden = !p.textContent.toLowerCase().includes(termo)\n})\n")
    trocar('estilo.css', '.vitrine {', '.busca { padding: 22px 40px 0; }\n.busca input { width: 320px; padding: 11px 14px; font-size: 16px; border: 2px solid #14506b; border-radius: 22px; }\n.produto[hidden] { display: none; }\n\n.vitrine {')
  }],
  [/promo|verão|verao/, 'O topo agora anuncia a promoção de verão.', () => trocar('index.html', '<p>Tudo para quem vive perto da água</p>', '<p class="promo">Promoção de verão: 20% em toda a loja</p>')],
  [/natal/, 'O topo agora anuncia o Natal.', () => trocar('index.html', '<p>Tudo para quem vive perto da água</p>', '<p class="natal">Natal na praia: frete grátis até dia 24</p>')]
]

const receita = RECEITAS.find(([padrao]) => padrao.test(pedido))
console.log('Agente de demonstração (sem IA).')
await esperar(Number(process.env.PEIXE_DEMO_ESPERA ?? 1200))
if (receita) {
  receita[2]()
  console.log(receita[1])
} else {
  console.log('Na demonstração só sei fazer: carrinho, busca, promoção, natal e "alinha à direita". Com o Claude ou o Codex, vale qualquer pedido.')
}
