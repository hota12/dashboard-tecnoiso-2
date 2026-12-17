<template>
  <!-- Senha -->
  <div v-if="!liberado" class="login-page">
    <div class="login-container">
      <div class="login-logo-area">
        <img src="/logo.png" alt="TecnoISO" class="login-logo" />
      </div>

      <div class="login-card">
        <h1 class="login-title">Programa de Indicações</h1>
        <p class="login-subtitle">Digite a senha do painel para continuar</p>

        <form @submit.prevent="entrar" class="login-form">
          <div v-if="erro" class="alert alert-danger">
            <i class="bi bi-exclamation-circle-fill"></i>
            {{ erro }}
          </div>

          <div class="form-group">
            <label class="form-label" for="senha-painel">Senha</label>
            <div class="form-input-wrapper">
              <i class="bi bi-lock form-input-icon"></i>
              <input
                id="senha-painel"
                v-model="senhaDigitada"
                :type="mostrarSenha ? 'text' : 'password'"
                class="form-input has-icon"
                style="padding-right: 42px"
                placeholder="Senha do painel"
                autocomplete="current-password"
                required
                :disabled="carregando"
              />
              <button
                type="button"
                class="password-toggle"
                @click="mostrarSenha = !mostrarSenha"
                :disabled="carregando"
              >
                <i :class="mostrarSenha ? 'bi bi-eye-slash' : 'bi bi-eye'"></i>
              </button>
            </div>
          </div>

          <button type="submit" class="btn btn-primary w-full login-btn" :disabled="carregando">
            <span v-if="carregando" class="spinner spinner-white"></span>
            <span v-else>Entrar</span>
          </button>
        </form>
      </div>
    </div>
  </div>

  <!-- Painel -->
  <div v-else class="publico-page">
    <header class="publico-header">
      <div class="publico-titulo">
        <img src="/simbolo.png" alt="" class="publico-simbolo" />
        <div>
          <h1>Programa de Indicações</h1>
          <span class="publico-periodo">{{ periodoTexto }}</span>
        </div>
      </div>
      <div class="publico-acoes">
        <label class="publico-mes">
          <span>Mês</span>
          <select v-model="mesSelecionado" class="form-input publico-mes-select" :disabled="carregando" @change="trocarMes">
            <option v-for="m in meses" :key="m.chave" :value="m.chave">{{ m.nome }}</option>
          </select>
        </label>
        <span v-if="atualizadoEm" class="publico-atualizado">Atualizado às {{ atualizadoEm }}</span>
        <button class="btn btn-secondary btn-sm" :disabled="carregando" @click="carregar()">
          <i class="bi bi-arrow-clockwise"></i> Atualizar
        </button>
        <button class="btn btn-secondary btn-sm" @click="sair">
          <i class="bi bi-box-arrow-right"></i> Sair
        </button>
      </div>
    </header>

    <main class="publico-conteudo">
      <promotoresDashboard
        :fonts-data="fontsData"
        :fonts-loading="fontsLoading"
        :filters="filtros"
        :rotulo-periodo="nomeMesSelecionado"
      />
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import axios from 'axios'
import promotoresDashboard from '@/dashboards/promotoresDashboard.vue'
import {
  PROMOTORES_FONT_KEY,
  PROMOTORES_PUBLICO_URL,
  PRIMEIRO_MES_PUBLICO,
} from '@/config/promotores'

// Página pública: não usa o login do painel nem o `api` com JWT. Um axios
// próprio, sem interceptadores, para um 401 aqui não derrubar a sessão de quem
// também estiver logado no painel interno.
const http = axios.create({ timeout: 30000 })

// A senha fica só nesta aba (sessionStorage) e vai no cabeçalho, nunca na URL.
const CHAVE_SESSAO = 'tecnoiso_promotores_publico'
const RECARREGAR_MS = 10 * 60 * 1000 // o extrator da Fluo roda a cada 10 min

const senhaDigitada = ref('')
const mostrarSenha = ref(false)
const liberado = ref(false)
const carregando = ref(false)
const erro = ref('')
const dados = ref(undefined)
const atualizadoEm = ref('')
let timer = null

const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const br = (s) => s.split('-').reverse().join('/')

// Meses do programa: de PRIMEIRO_MES_PUBLICO até o mês atual (o mais recente
// primeiro). Um mês novo entra sozinho na virada. Abre no mês atual.
const chaveMes = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
const nomeMes = (ano, mes) => {
  const s = new Date(ano, mes - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const meses = computed(() => {
  const lista = []
  let [ano, mes] = PRIMEIRO_MES_PUBLICO.split('-').map(Number)
  const atual = chaveMes(new Date())
  for (let i = 0; i < 120; i++) {
    const chave = `${ano}-${pad(mes)}`
    if (chave > atual) break
    lista.unshift({ chave, nome: nomeMes(ano, mes) })
    if (++mes > 12) { mes = 1; ano++ }
  }
  return lista
})

const mesSelecionado = ref(meses.value[0]?.chave ?? chaveMes(new Date()))

const nomeMesSelecionado = computed(() => {
  const [ano, mes] = mesSelecionado.value.split('-').map(Number)
  return nomeMes(ano, mes)
})

// Sempre um mês inteiro: é o único período que o webhook público aceita
const filtros = computed(() => {
  const [ano, mes] = mesSelecionado.value.split('-').map(Number)
  return {
    startDate: iso(new Date(ano, mes - 1, 1)),
    endDate: iso(new Date(ano, mes, 0)),
  }
})

const periodoTexto = computed(() =>
  `${br(filtros.value.startDate)} a ${br(filtros.value.endDate)}`
)

function trocarMes() {
  dados.value = undefined // mostra o carregando, sem números do mês anterior
  carregar()
}

const fontsData = computed(() =>
  dados.value === undefined ? {} : { [PROMOTORES_FONT_KEY]: dados.value }
)
const fontsLoading = computed(() => ({ [PROMOTORES_FONT_KEY]: carregando.value }))

async function carregar(senha = sessionStorage.getItem(CHAVE_SESSAO)) {
  if (!senha) return false
  carregando.value = true
  erro.value = ''
  try {
    const res = await http.get(PROMOTORES_PUBLICO_URL, {
      params: filtros.value,
      headers: { 'X-Painel-Senha': senha },
    })
    dados.value = res.data
    sessionStorage.setItem(CHAVE_SESSAO, senha)
    liberado.value = true
    atualizadoEm.value = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    agendar()
    return true
  } catch (e) {
    if (e.response?.status === 401) {
      sair()
      erro.value = 'Senha incorreta'
    } else if (liberado.value) {
      dados.value = null // o painel mostra "Erro ao carregar"
    } else {
      erro.value = 'Não foi possível carregar o painel. Tente de novo em instantes.'
    }
    return false
  } finally {
    carregando.value = false
  }
}

async function entrar() {
  const ok = await carregar(senhaDigitada.value)
  if (ok) senhaDigitada.value = ''
}

function agendar() {
  clearInterval(timer)
  timer = setInterval(() => carregar(), RECARREGAR_MS)
}

function sair() {
  clearInterval(timer)
  sessionStorage.removeItem(CHAVE_SESSAO)
  liberado.value = false
  dados.value = undefined
}

// noindex também na página (o vercel.json manda X-Robots-Tag nas rotas /p/)
let metaRobots = null
onMounted(() => {
  document.title = 'Programa de Indicações · TecnoISO'
  metaRobots = document.createElement('meta')
  metaRobots.name = 'robots'
  metaRobots.content = 'noindex, nofollow'
  document.head.appendChild(metaRobots)
  carregar()
})

onBeforeUnmount(() => {
  clearInterval(timer)
  metaRobots?.remove()
})
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  background-color: var(--color-sidebar-bg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.login-container {
  width: 100%;
  max-width: 420px;
  padding: 24px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
}

.login-logo {
  height: 56px;
  object-fit: contain;
  filter: brightness(0) invert(1);
}

.login-card {
  background: var(--color-bg);
  border-radius: var(--radius-xl);
  padding: 36px 32px;
  width: 100%;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.35);
}

.login-title {
  font-size: var(--font-xl);
  font-weight: 800;
  color: var(--color-text);
  text-align: center;
  margin-bottom: 6px;
}

.login-subtitle {
  font-size: var(--font-sm);
  color: var(--color-placeholder);
  text-align: center;
  margin-bottom: 28px;
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.login-btn {
  width: 100%;
  justify-content: center;
  padding: 13px;
  font-size: var(--font-md);
  margin-top: 4px;
}

.password-toggle {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  color: var(--color-placeholder);
  padding: 4px;
  display: flex;
  align-items: center;
}

.publico-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.publico-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 24px;
  background: var(--color-bg);
  border-bottom: 1px solid var(--color-card-border);
}

.publico-titulo {
  display: flex;
  align-items: center;
  gap: 12px;
}

.publico-titulo h1 {
  font-size: var(--font-lg);
  font-weight: 800;
  color: var(--color-text);
  margin: 0;
}

.publico-simbolo {
  height: 32px;
  object-fit: contain;
}

.publico-periodo,
.publico-atualizado {
  font-size: var(--font-xs);
  color: var(--color-placeholder);
}

.publico-acoes {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.publico-mes {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--font-xs);
  font-weight: 600;
  color: var(--color-placeholder);
}

.publico-mes-select {
  width: auto;
  min-width: 170px;
  padding: 6px 10px;
  font-size: var(--font-sm);
}

.publico-conteudo {
  flex: 1;
  padding: 24px;
}

@media (max-width: 640px) {
  .publico-conteudo { padding: 14px; }
}
</style>
