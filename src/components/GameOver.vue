<script setup lang="ts">
import { computed } from 'vue'
import type { GameState } from '../types'
const props = defineProps<{ state: GameState }>()
const emit = defineEmits<{ replay: []; home: [] }>()
const winner = computed(() => props.state.players.find(p => p.id === props.state.winner))
</script>

<template>
  <div class="over">
    <div class="panel card">
      <div class="confetti">🎉 🌸 🎊 🌸 🎉</div>
      <div class="mascot">🐘</div>
      <h1>{{ winner ? `${winner.name} a gagné !` : 'Partie terminée' }}</h1>
      <p class="msg" v-if="winner">
        Bravo ! Ganesh est fier de toi. Tu as conquis la Belgique avec sagesse et bonne humeur.
      </p>
      <p class="msg" v-else>
        Belle partie ! Chaque promenade dans Ganopoly est une nouvelle aventure.
      </p>
      <div class="standings">
        <div v-for="p in [...state.players].sort((a,b)=> (a.bankrupt===b.bankrupt? b.money-a.money : a.bankrupt?1:-1))" :key="p.id" class="row">
          <span class="tok">{{ p.token }}</span>
          <span class="name">{{ p.name }}</span>
          <span class="money" :class="{broke:p.bankrupt}">{{ p.bankrupt ? 'Faillite' : p.money + ' ' + state.config.currency }}</span>
        </div>
      </div>
      <div class="actions">
        <button @click="emit('replay')">Rejouer</button>
        <button class="secondary" @click="emit('home')">Accueil</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.over{min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; background:radial-gradient(circle at top, #fff8e6, #fbf6ec 60%);}
.card{max-width:640px; width:100%; text-align:center; padding:32px;}
.confetti{font-size:2rem; letter-spacing:8px; animation: float 2s ease-in-out infinite;}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
.mascot{font-size:72px; margin:8px 0;}
h1{margin:0; font-size:2.4rem; color:#5a3d2e;}
.msg{color:var(--ink-soft); font-size:1.05rem; margin:10px 0 20px;}
.standings{margin:16px 0; text-align:left;}
.row{display:flex; align-items:center; gap:10px; padding:10px 8px; border-bottom:1px dashed #eadfce;}
.tok{font-size:1.4rem;}
.name{flex:1; font-weight:700;}
.money{font-weight:700; color:var(--sage);}
.money.broke{color:#b05a4a;}
.actions{display:flex; gap:10px; justify-content:center; margin-top:20px;}
</style>
