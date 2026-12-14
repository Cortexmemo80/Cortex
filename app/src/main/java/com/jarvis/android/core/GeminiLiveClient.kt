package com.jarvis.android.core

import android.util.Base64
import android.util.Log
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Gemini Live (BidiGenerateContent) WebSocket istemcisi.
 * Python'daki google-genai `client.aio.live.connect(...)` karsiligi.
 */
class GeminiLiveClient(
    private val apiKey: String,
    private val listener: Listener,
) {
    interface Listener {
        fun onSetupComplete()
        fun onAudio(pcm: ByteArray)
        fun onOutputTranscript(text: String)
        fun onInputTranscript(text: String)
        fun onTurnComplete()
        fun onInterrupted()
        fun onToolCall(calls: List<FunctionCall>)
        fun onClosed(reason: String, error: Boolean)
    }

    data class FunctionCall(val id: String, val name: String, val args: JSONObject)

    companion object {
        const val LIVE_MODEL = "models/gemini-2.5-flash-native-audio-latest"
        private const val URL =
            "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent"
        private const val TAG = "JarvisLive"

        val http: OkHttpClient by lazy {
            OkHttpClient.Builder()
                .readTimeout(0, TimeUnit.MILLISECONDS)
                .pingInterval(20, TimeUnit.SECONDS)
                .build()
        }
    }

    private var ws: WebSocket? = null
    @Volatile private var closed = false

    fun connect(systemInstruction: String, tools: JSONArray, voice: String) {
        val req = Request.Builder().url("$URL?key=$apiKey").build()
        ws = http.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                val setup = JSONObject().put("setup", JSONObject().apply {
                    put("model", LIVE_MODEL)
                    put("generationConfig", JSONObject().apply {
                        put("responseModalities", JSONArray().put("AUDIO"))
                        put("speechConfig", JSONObject().put("voiceConfig",
                            JSONObject().put("prebuiltVoiceConfig", JSONObject().put("voiceName", voice))))
                    })
                    put("systemInstruction", JSONObject().put("parts",
                        JSONArray().put(JSONObject().put("text", systemInstruction))))
                    put("tools", JSONArray().put(JSONObject().put("functionDeclarations", tools)))
                    put("inputAudioTranscription", JSONObject())
                    put("outputAudioTranscription", JSONObject())
                })
                webSocket.send(setup.toString())
            }

            override fun onMessage(webSocket: WebSocket, text: String) = handle(text)
            override fun onMessage(webSocket: WebSocket, bytes: ByteString) = handle(bytes.utf8())

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
                finish("Baglanti kapandi ($code) $reason", code != 1000)
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                finish("Baglanti kapandi ($code) $reason", code != 1000)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                val body = try { response?.body?.string()?.take(300) } catch (_: Exception) { null }
                finish("${t.message ?: t.javaClass.simpleName}${if (body.isNullOrBlank()) "" else " — $body"}", true)
            }
        })
    }

    private fun finish(reason: String, error: Boolean) {
        if (closed) return
        closed = true
        listener.onClosed(reason, error)
    }

    private fun handle(raw: String) {
        val msg = try { JSONObject(raw) } catch (e: Exception) {
            Log.w(TAG, "JSON degil: ${raw.take(120)}"); return
        }
        if (msg.has("setupComplete")) listener.onSetupComplete()

        msg.optJSONObject("serverContent")?.let { sc ->
            sc.optJSONObject("modelTurn")?.optJSONArray("parts")?.let { parts ->
                for (i in 0 until parts.length()) {
                    val inline = parts.optJSONObject(i)?.optJSONObject("inlineData") ?: continue
                    val data = inline.optString("data")
                    if (data.isNotEmpty()) listener.onAudio(Base64.decode(data, Base64.DEFAULT))
                }
            }
            sc.optJSONObject("outputTranscription")?.optString("text")?.let {
                if (it.isNotBlank()) listener.onOutputTranscript(it)
            }
            sc.optJSONObject("inputTranscription")?.optString("text")?.let {
                if (it.isNotBlank()) listener.onInputTranscript(it)
            }
            if (sc.optBoolean("interrupted")) listener.onInterrupted()
            if (sc.optBoolean("turnComplete")) listener.onTurnComplete()
        }

        msg.optJSONObject("toolCall")?.optJSONArray("functionCalls")?.let { arr ->
            val calls = (0 until arr.length()).mapNotNull { i ->
                val fc = arr.optJSONObject(i) ?: return@mapNotNull null
                FunctionCall(fc.optString("id"), fc.optString("name"), fc.optJSONObject("args") ?: JSONObject())
            }
            if (calls.isNotEmpty()) listener.onToolCall(calls)
        }

        msg.optJSONObject("goAway")?.let {
            Log.i(TAG, "goAway: $it")
        }
    }

    private fun send(obj: JSONObject): Boolean = ws?.send(obj.toString()) ?: false

    fun sendAudio(pcm16k: ByteArray, len: Int) {
        val b64 = Base64.encodeToString(pcm16k, 0, len, Base64.NO_WRAP)
        send(JSONObject().put("realtimeInput", JSONObject().put("audio",
            JSONObject().put("data", b64).put("mimeType", "audio/pcm;rate=16000"))))
    }

    fun sendImage(jpeg: ByteArray) {
        val b64 = Base64.encodeToString(jpeg, Base64.NO_WRAP)
        send(JSONObject().put("realtimeInput", JSONObject().put("video",
            JSONObject().put("data", b64).put("mimeType", "image/jpeg"))))
    }

    fun sendAudioStreamEnd() {
        send(JSONObject().put("realtimeInput", JSONObject().put("audioStreamEnd", true)))
    }

    fun sendText(text: String) {
        send(JSONObject().put("clientContent", JSONObject()
            .put("turns", JSONArray().put(JSONObject().put("role", "user")
                .put("parts", JSONArray().put(JSONObject().put("text", text)))))
            .put("turnComplete", true)))
    }

    fun sendToolResponses(responses: List<Triple<String, String, String>>) {
        val arr = JSONArray()
        for ((id, name, result) in responses) {
            arr.put(JSONObject().put("id", id).put("name", name)
                .put("response", JSONObject().put("result", result)))
        }
        send(JSONObject().put("toolResponse", JSONObject().put("functionResponses", arr)))
    }

    fun close() {
        val w = ws
        ws = null
        finish("istemci kapatti", false)
        try { w?.close(1000, "bye") } catch (_: Exception) {}
    }
}
