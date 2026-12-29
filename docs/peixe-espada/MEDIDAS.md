# Medidas

A abertura do Peixe-espada não pode ficar mais lenta que a do Orca na mesma máquina.

| Data       | Versão                            | Máquina                                                  | Abrir a janela | Tela carregada |
| ---------- | --------------------------------- | -------------------------------------------------------- | -------------- | -------------- |
| 29/12/2026 | Orca 1.4.214, sem mudanças no app | Linux na nuvem, sem placa de vídeo, compilação de testes | 1,60 s         | 2,27 s         |

Mediana de cinco aberturas; a primeira, com o disco frio, levou 8,73 s. Para repetir:
`node tests/tools/benchmarks/startup-time-bench.mjs --iterations 5`, depois de compilar. No Windows ainda não foi medido.
