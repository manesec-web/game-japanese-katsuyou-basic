<script setup>
import { inject, ref } from 'vue'
import { Grip } from 'lucide-vue-next'
import SiteHead from '../components/SiteHead.vue'
import ThemeToggle from '../components/ThemeToggle.vue'
import BuildFooter from '../components/BuildFooter.vue'
import AboutSheet from '../components/AboutSheet.vue'
import WordWhiteboard from '../components/WordWhiteboard.vue'
import { holidayForDate } from '../study/holiday-dates.js'
import { getHolidayWhiteboard } from '../study/holiday-whiteboards.js'

const store = inject('store')
const sheetOpen = ref(false)
const holidayDrawing = getHolidayWhiteboard(holidayForDate(new Date()))

function enter(mode) {
  store.send('nav.go', { screen: 'picker', mode })
}

function openLearn() {
  store.send('nav.go', { screen: 'learn' })
}
</script>

<template>
  <section class="home" :class="{ 'home--holiday': Boolean(holidayDrawing) }">
    <a
      class="icon-button home-portal"
      href="/"
      aria-label="返回應用主頁"
      title="返回應用主頁"
    >
      <Grip :size="22" aria-hidden="true" />
    </a>

    <div class="home-head">
      <SiteHead>
        <template #aside>
          <span class="home-theme">
            <ThemeToggle />
          </span>
        </template>
      </SiteHead>
    </div>

    <div v-if="holidayDrawing" class="home-holiday">
      <WordWhiteboard
        :drawing="holidayDrawing"
        :active="true"
        :frameless="true"
        :show-replay="false"
        :aria-label="holidayDrawing.label"
      />
    </div>

    <div class="home-actions">
      <button class="button primary home-button" type="button" @click="openLearn">學習</button>
      <button class="button primary home-button" type="button" @click="enter('dict')">字典</button>
      <button class="button primary home-button" type="button" @click="enter('card')">翻卡練習</button>
      <button class="button primary home-button" type="button" @click="enter('quiz')">測驗</button>
    </div>

    <BuildFooter feedback @open="sheetOpen = true" />
    <AboutSheet :open="sheetOpen" @close="sheetOpen = false" />
  </section>
</template>

<style scoped>
.home {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: calc(100dvh - 64px);
  padding-bottom: max(8px, env(safe-area-inset-bottom));
  gap: 32px;
}

.home--holiday {
  gap: 20px;
}

.icon-button {
  border: 0;
  background: transparent;
  color: var(--ink);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  text-decoration: none;
  cursor: pointer;
  transition: background 140ms ease, transform 140ms ease;
}

.icon-button:hover {
  background: var(--tint);
}

.icon-button:active {
  transform: scale(0.97);
}

.home-portal {
  position: absolute;
  top: 0;
  right: 0;
}

.home-head {
  margin-top: max(48px, 8vh);
}

.home--holiday .home-head {
  margin-top: max(28px, 4vh);
}

.home-holiday {
  width: min(100%, 360px);
  margin: 0 auto;
}

.home-actions {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* The theme switch rides on the head's subtitle line, a short gap after the
   習 of 動詞轉型練習: it takes the right track of SiteHead's subtitle grid, so
   it starts where that word ends and the label stays centred. The grid
   centres its items vertically on the line. */
.home-theme {
  display: inline-flex;
  grid-column: 3;
  justify-self: start;
  margin-left: 8px;
}

/* The first three choices on the home screen stay tall and easy to hit. */
.home-button {
  min-height: 60px;
  font-size: 18px;
  letter-spacing: 0.08em;
}

@media (max-width: 550px) {
  /* Full-bleed column: only its 20px top padding sits above the content. */
  .home {
    min-height: calc(100dvh - 20px);
  }
}
</style>
