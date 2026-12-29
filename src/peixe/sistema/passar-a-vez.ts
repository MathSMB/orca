import { randomUUID } from 'node:crypto'
import { NATIVE_CHAT_USAGE_LIMIT_CONTINUE_MESSAGE } from '../../shared/native-chat/transcript/continuation/native-chat-usage-limit-cut'
import { isStructuredAgentId } from '../../shared/agent-session/lifecycle/provider-handles/agent-session-provider-handle-encoding'
import { structuredAgentSessionMessageSendMutation } from '../../shared/agent-session/requests/structured-agent-session-send-mutation'
import type { UsageLimitContinueDeps } from '../../main/native-chat/agent-session-wire/recovery/structured-agent-session-usage-limit-continue-deps'
import {
  attemptIdentity,
  usageLimitContinueMessageId,
  usageLimitContinueTag,
  type HostUsageLimitCut
} from '../../main/native-chat/agent-session-wire/recovery/structured-agent-session-usage-limit-chain'
import type { UsageLimitColdCuts } from '../../main/native-chat/agent-session-wire/recovery/structured-agent-session-usage-limit-cold-cuts'
import { RestartContinuationSupersededError } from '../../main/native-chat/agent-session-wire/recovery/structured-agent-session-restart-continuation'
import { proximaIa } from '../regras/proxima-ia'

// Prova, sem tela: a ordem vem do ambiente. No produto, vem da escolha da pessoa.
const ORDEM = (process.env.PEIXE_ORDEM_DAS_IAS ?? '').split(',').filter(isStructuredAgentId)

const tentados = new Set<string>()

/** Continua a mesma conversa na próxima IA. Verdadeiro: a vez já foi passada, e ninguém mais envia. */
export async function passarAVez(
  deps: UsageLimitContinueDeps,
  cold: UsageLimitColdCuts,
  id: string,
  corte: HostUsageLimitCut
): Promise<boolean> {
  const registro = deps.host.store.getRecord(id)
  const proxima = registro && proximaIa(ORDEM, registro.provider)
  if (!proxima || corte.signedOut || corte.switchOnly) {
    return false
  }
  const chave = `${id}:${attemptIdentity(corte)}`
  if (tentados.has(chave)) {
    return true
  }
  tentados.add(chave)
  const resultado = await deps.send({
    ...structuredAgentSessionMessageSendMutation({
      sessionId: id,
      clientOperationId: usageLimitContinueMessageId(
        deps.now(),
        usageLimitContinueTag(corte),
        randomUUID().replaceAll('-', '').slice(0, 16)
      ),
      expectedRuntimeFence: registro.lease.runtimeFence,
      body: {
        kind: 'message',
        role: 'user',
        blocks: [{ type: 'text', text: NATIVE_CHAT_USAGE_LIMIT_CONTINUE_MESSAGE }]
      },
      usageLimitContinuationOfTurnItemId: corte.turnItemId,
      targetSelection: { agent: proxima }
    }),
    beforeRun: async () => {
      const agora = await cold.read(id)
      if (!agora || attemptIdentity(agora) !== attemptIdentity(corte)) {
        throw new RestartContinuationSupersededError()
      }
    }
  })
  deps.host.logger.warn('rodizio', {
    scope: 'peixe-rodizio',
    sessionId: id,
    error: JSON.stringify({ proxima, ok: resultado.ok, r: resultado.ok ? '' : resultado.refusal })
  })
  return true
}
