// Fontes do painel de Promotores (programa de indicações dos técnicos).

// GET font-promotores: painel interno, com login (JWT). É também a chave que o
// promotoresDashboard.vue usa para ler os dados em `fontsData`.
export const PROMOTORES_FONT_KEY =
  'https://domador-n8n-tecnoiso.2wdiso.easypanel.host/webhook/75a2d39c-fe4e-4a3c-980b-0b654bfdb7b7'

// GET promotores-publico: link público /p/promotores. Não usa JWT; confere a
// senha do cabeçalho X-Painel-Senha contra o hash da Data Table
// "acessos-publicos" e devolve os mesmos dados (mesmo sub-workflow).
export const PROMOTORES_PUBLICO_URL =
  'https://domador-n8n-tecnoiso.2wdiso.easypanel.host/webhook/302c157f-583e-4d39-b30b-bc2255b12af2'

// Primeiro mês que o link público deixa escolher (AAAA-MM). A lista vai dele
// até o mês atual e abre no mês atual. O webhook público recusa qualquer outro
// período: se mudar aqui, mude também PRIMEIRO_MES no nó "Confere senha".
export const PRIMEIRO_MES_PUBLICO = '2026-11'
