<script setup lang="ts">
import { reactive, ref } from 'vue'
import HomeScreen from './components/HomeScreen.vue'
import GameBoard from './components/GameBoard.vue'
import GameOver from './components/GameOver.vue'
import { createGame, aiStep, endTurn } from './engine/game'
import type { GameState } from './types'

const screen = ref<'home'|'game'|'over'>('home')
const state = ref<GameState | null>(null)
let aiTimer: number | null = null

function start(payload: { names: string[]; tokens: string[]; isAI: boolean[] }) {
  state.value = reactive(createGame(payload.names, payload.tokens, payload.isAI)) as unknown as GameState
  screen.value = 'game'
  scheduleAI()
}

function scheduleAI() {
  if (aiTimer) { window.clearTimeout(aiTimer); aiTimer = null }
  const s = state.value
  if (!s) return
  if (s.phase === 'gameover') { screen.value = 'over'; return }
  const p = s.players[s.current]
  if (!p) return
  if (p.bankrupt) {
    s.phase = 'endturn'
    endTurn(s)
    scheduleAI()
    return
  }
  const auctionAI = s.phase === 'auction' && !!s.auction && !!s.players.find(pl=>pl.id===s.auction!.current)?.isAI
  if (!p.isAI && !auctionAI) return
  aiTimer = window.setTimeout(() => {
    if (!state.value) return
    aiStep(state.value)
    if (state.value.phase === 'gameover') { screen.value = 'over'; return }
    scheduleAI()
  }, 750)
}

function onAction() {
  // called after any user action so AI can continue
  if (state.value?.phase === 'gameover') { screen.value = 'over'; return }
  scheduleAI()
}

function goHome() {
  if (aiTimer) window.clearTimeout(aiTimer)
  state.value = null
  screen.value = 'home'
}

function replay() {
  if (!state.value) { goHome(); return }
  const s = state.value
  start({ names: s.players.map(p=>p.name), tokens: s.players.map(p=>p.token), isAI: s.players.map(p=>p.isAI) })
}
</script>

<template>
  <div class="app">
    <HomeScreen v-if="screen==='home'" @start="start" />
    <GameBoard v-else-if="screen==='game' && state" :state="state" @action="onAction" @quit="goHome" />
    <GameOver v-else-if="screen==='over' && state" :state="state" @replay="replay" @home="goHome" />
  </div>
</template>

<style scoped>
.app{min-height:100vh;}
</style>
