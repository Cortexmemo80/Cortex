package com.jarvis.android.core

import android.content.Context
import org.json.JSONObject
import java.io.File

/** memory/memory_manager.py'nin birebir karsiligi. */
object MemoryManager {
    private lateinit var file: File
    private val lock = Any()

    /** Hafiza degisince cagrilir (hesap senkronizasyonu icin). */
    @Volatile var onChange: (() -> Unit)? = null
    private fun changed() { try { onChange?.invoke() } catch (_: Exception) {} }

    fun init(context: Context) {
        file = File(context.filesDir, "memory/memory.json")
    }

    fun load(): JSONObject = synchronized(lock) { JsonFiles.readObject(file) }

    fun update(data: JSONObject) = synchronized(lock) {
        val mem = JsonFiles.readObject(file)
        deepMerge(mem, data)
        JsonFiles.write(file, mem); changed()
    }

    private fun deepMerge(base: JSONObject, update: JSONObject) {
        for (k in update.keys()) {
            val v = update.get(k)
            val existing = base.opt(k)
            if (v is JSONObject && existing is JSONObject) deepMerge(existing, v) else base.put(k, v)
        }
    }

    private fun entryValueText(value: Any?): String = when (value) {
        is JSONObject -> if (value.has("value")) value.opt("value")?.toString() ?: "" else value.toString()
        else -> value?.toString() ?: ""
    }

    private fun entryMatches(needle: String, category: String, key: String, value: Any?): Boolean {
        val hay = listOf(
            TextNorm.normalize(category), TextNorm.normalize(key), TextNorm.normalize(entryValueText(value))
        )
        if (hay.any { needle in it }) return true
        val toks = TextNorm.tokens(needle).filter { it.length >= 3 }
        if (toks.isEmpty()) return false
        val entryToks = hay.flatMap { TextNorm.tokens(it) }
        val matched = toks.count { t -> entryToks.any { e -> t in e || e in t } }
        return if (toks.size == 1) matched == 1 else matched >= minOf(2, toks.size)
    }

    fun delete(categoryIn: String?, keyIn: String?, matchIn: String?): String = synchronized(lock) {
        val mem = JsonFiles.readObject(file)
        if (mem.length() == 0) return "Hafizada silinecek bir kayit yok."
        val category = (categoryIn ?: "").trim()
        val key = (keyIn ?: "").trim()
        val match = (matchIn ?: "").trim()

        if (category.isNotEmpty() && key.isNotEmpty()) {
            val bucket = mem.optJSONObject(category)
            if (bucket != null && bucket.has(key)) {
                bucket.remove(key)
                if (bucket.length() == 0) mem.remove(category)
                JsonFiles.write(file, mem); changed()
                return "$category/$key hafizadan kaldirildi."
            }
            return "Bu hafiza kaydini bulamadim."
        }

        val needle = TextNorm.normalize(match.ifEmpty { key })
        if (needle.isEmpty()) return "Silmek icin category/key veya match_text gerekli."

        for (cat in mem.keys().asSequence().toList()) {
            val bucket = mem.opt(cat)
            if (bucket !is JSONObject) {
                if (entryMatches(needle, cat, cat, bucket)) {
                    mem.remove(cat); JsonFiles.write(file, mem); changed()
                    return "$cat hafizadan kaldirildi."
                }
                continue
            }
            for (itemKey in bucket.keys().asSequence().toList()) {
                if (entryMatches(needle, cat, itemKey, bucket.opt(itemKey))) {
                    bucket.remove(itemKey)
                    if (bucket.length() == 0) mem.remove(cat)
                    JsonFiles.write(file, mem); changed()
                    return "$cat/$itemKey hafizadan kaldirildi."
                }
            }
        }
        return "Eslestigim bir hafiza kaydi bulamadim."
    }

    private fun hasEntries(mem: JSONObject): Boolean {
        for (k in mem.keys()) {
            val v = mem.opt(k)
            if (v is JSONObject) { if (v.length() > 0) return true }
            else if (v != null && v != JSONObject.NULL && v.toString().isNotEmpty() && v.toString() != "[]") return true
        }
        return false
    }

    fun formatForPrompt(mem: JSONObject = load()): String {
        if (mem.length() == 0 || !hasEntries(mem)) return ""
        val lines = mutableListOf("[KULLANICI HAKKINDA BİLGİLER]")
        for (category in mem.keys()) {
            val items = mem.opt(category)
            if (items is JSONObject) {
                for (key in items.keys()) {
                    val v = items.opt(key)
                    if (category == "whatsapp_contacts" && v is JSONObject) {
                        val display = v.optString("display_name", key)
                        val value = v.optString("value", "")
                        val aliases = v.optJSONArray("aliases")
                        val aliasStr = if (aliases != null && aliases.length() > 0)
                            " aliases=" + (0 until aliases.length()).joinToString(", ") { aliases.optString(it) } else ""
                        lines.add("  $category/$display: $value$aliasStr")
                    } else {
                        val value = if (v is JSONObject && v.has("value")) v.opt("value") else v
                        lines.add("  $category/$key: $value")
                    }
                }
            } else {
                lines.add("  $category: $items")
            }
        }
        return lines.joinToString("\n")
    }
}
