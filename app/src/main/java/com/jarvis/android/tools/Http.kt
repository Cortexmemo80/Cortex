package com.jarvis.android.tools

import com.jarvis.android.core.GeminiLiveClient
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit

object Http {
    private val client by lazy {
        GeminiLiveClient.http.newBuilder()
            .readTimeout(30, TimeUnit.SECONDS)
            .connectTimeout(14, TimeUnit.SECONDS)
            .build()
    }

    data class Resp(val code: Int, val body: String) { val ok get() = code in 200..299 }

    fun get(url: String, params: Map<String, String> = emptyMap(), headers: Map<String, String> = emptyMap()): Resp {
        val b = url.toHttpUrl().newBuilder()
        params.forEach { (k, v) -> b.addQueryParameter(k, v) }
        val rb = Request.Builder().url(b.build())
        headers.forEach { (k, v) -> rb.header(k, v) }
        client.newCall(rb.build()).execute().use { r -> return Resp(r.code, r.body?.string() ?: "") }
    }

    fun postJson(url: String, json: String): Resp {
        val req = Request.Builder().url(url)
            .post(json.toRequestBody("application/json; charset=utf-8".toMediaType())).build()
        client.newCall(req).execute().use { r -> return Resp(r.code, r.body?.string() ?: "") }
    }
}
