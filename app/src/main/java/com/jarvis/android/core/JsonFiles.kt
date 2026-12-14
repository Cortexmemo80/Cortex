package com.jarvis.android.core

import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.Normalizer

object JsonFiles {
    fun readObject(file: File): JSONObject = try {
        if (file.exists()) JSONObject(file.readText(Charsets.UTF_8)) else JSONObject()
    } catch (_: Exception) {
        JSONObject()
    }

    fun write(file: File, obj: Any) {
        file.parentFile?.mkdirs()
        val text = when (obj) {
            is JSONObject -> obj.toString(2)
            is JSONArray -> obj.toString(2)
            else -> obj.toString()
        }
        val tmp = File(file.parentFile, file.name + ".tmp")
        tmp.writeText(text, Charsets.UTF_8)
        if (!tmp.renameTo(file)) {
            file.writeText(text, Charsets.UTF_8)
            tmp.delete()
        }
    }
}

object TextNorm {
    private val combining = Regex("\\p{Mn}+")
    private val spaces = Regex("\\s+")

    /** memory_manager._normalize_text / whatsapp._normalize_lookup karsiligi. */
    fun normalize(text: String?): String {
        var t = (text ?: "").trim().lowercase()
        t = Normalizer.normalize(t, Normalizer.Form.NFKD)
        t = combining.replace(t, "")
        t = t.replace("ı", "i")
        return spaces.replace(t, " ").trim()
    }

    fun tokens(text: String?): List<String> =
        normalize(text).split(Regex("[^a-z0-9]+")).filter { it.isNotEmpty() }
}
