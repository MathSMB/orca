/**
 * Segura programas que falam mais rápido do que a tela desenha: conta o que foi enviado e ainda
 * não desenhado, pausa acima do limite alto e retoma abaixo do baixo.
 */
export class Vazao {
  private pendente = 0
  private pausado = false

  constructor(
    private readonly pausar: () => void,
    private readonly retomar: () => void,
    private readonly alto = 400_000,
    private readonly baixo = 80_000
  ) {}

  enviou(quantos: number): void {
    this.pendente += quantos
    if (!this.pausado && this.pendente > this.alto) {
      this.pausado = true
      this.pausar()
    }
  }

  desenhou(quantos: number): void {
    this.pendente = Math.max(0, this.pendente - quantos)
    if (this.pausado && this.pendente < this.baixo) {
      this.pausado = false
      this.retomar()
    }
  }

  /** A tela sumiu ou recarregou: o que ela devia confirmar não virá mais. */
  zerar(): void {
    this.desenhou(this.pendente)
  }
}
