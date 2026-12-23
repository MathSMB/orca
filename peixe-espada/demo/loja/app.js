const produtos = [
  { icone: '🥽', nome: 'Máscara de mergulho', preco: 129 },
  { icone: '🎣', nome: 'Vara de pesca', preco: 249 },
  { icone: '🧭', nome: 'Bússola de bordo', preco: 189 },
  { icone: '🏄', nome: 'Prancha iniciante', preco: 899 }
]

const vitrine = document.getElementById('vitrine')
for (const p of produtos) {
  const cartao = document.createElement('article')
  cartao.className = 'produto'
  cartao.innerHTML = `<b>${p.icone}</b><h3>${p.nome}</h3><span>R$ ${p.preco}</span>`
  vitrine.append(cartao)
}
