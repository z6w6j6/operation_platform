<script setup>
import {ref} from 'vue'
const selected=ref(2),zoom=ref()
</script>
<template>
<div class="gallery"><img :src="'./'+selected+'.png'" alt="设计效果图" width="230" @click="zoom.showModal()">
<div><h3>设计图集</h3><p>AI 设计效果图 · 点击主图放大</p>
<button v-for="i in [0,1,2]" :key="i" :class="{active:selected===i}" @click="selected=i"><img :src="'./'+i+'.png'" width="60" :alt="'设计图 '+(i+1)"></button></div></div>
<dialog ref="zoom" @click="zoom.close()"><img :src="'./'+selected+'.png'" style="max-width:100%;max-height:80vh" alt="设计大图"></dialog>
</template>
<style scoped>
.gallery{display:flex;align-items:center;gap:24px;flex-wrap:wrap;margin-top:20px}
img{border-radius:10px;display:block}button{padding:6px;margin:3px}
</style>
