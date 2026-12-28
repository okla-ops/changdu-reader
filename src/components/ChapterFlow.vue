<script setup>
defineProps({
  chapter: { type: Object, required: true }
})
</script>

<template>
  <section class="p-chapter">
    <h2 class="chapter-title">{{ chapter.title }}</h2>
    <p v-for="(p, pi) in chapter.paragraphs" :key="pi" class="para" :data-pi="pi">{{ p }}</p>
  </section>
</template>

<style scoped>
.p-chapter {
  font-family: var(--font-stack, var(--serif));
  font-size: var(--font-size, 20px);
  line-height: var(--line-height, 1.85);
  color: var(--fg);
}

.chapter-title {
  font-family: var(--font-stack, var(--serif));
  font-size: 1.16em;
  font-weight: 600;
  line-height: 1.42;
  margin: 0 0 0.95em;
  text-align: left;
  letter-spacing: 0.02em;
  color: var(--fg);
  break-after: avoid;
  page-break-after: avoid;
}

.para {
  margin: 0 0 var(--para-space, 0.85em);
  text-indent: 2em;
  text-align: justify;
  text-justify: inter-ideograph;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.p-chapter .para:last-child {
  margin-bottom: 0;
}
</style>
