package com.jarvis.android.core

import android.annotation.SuppressLint
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.media.audiofx.AcousticEchoCanceler
import android.media.audiofx.NoiseSuppressor
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import kotlin.math.abs
import kotlin.math.min

/**
 * pyaudio karsiligi: 16 kHz mono mikrofon girisi, 24 kHz mono hoparlor cikisi.
 */
class AudioEngine(
    private val onMic: (ByteArray, Int) -> Unit,
    private val onPlaybackIdle: () -> Unit,
) {
    companion object {
        const val SEND_RATE = 16000
        const val RECV_RATE = 24000
        const val CHUNK = 1024 * 2 // 1024 ornek * 2 bayt
    }

    private var record: AudioRecord? = null
    private var track: AudioTrack? = null
    private var aec: AcousticEchoCanceler? = null
    private var ns: NoiseSuppressor? = null
    private val playQueue = LinkedBlockingQueue<ByteArray>()
    @Volatile private var running = false
    @Volatile var isPlaying = false
        private set
    private var micThread: Thread? = null
    private var playThread: Thread? = null

    @SuppressLint("MissingPermission")
    fun start() {
        if (running) return
        running = true

        val minIn = AudioRecord.getMinBufferSize(SEND_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val rec = AudioRecord(
            MediaRecorder.AudioSource.VOICE_COMMUNICATION, SEND_RATE,
            AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(minIn, CHUNK * 4)
        )
        record = rec
        try {
            if (AcousticEchoCanceler.isAvailable()) aec = AcousticEchoCanceler.create(rec.audioSessionId)?.apply { enabled = true }
            if (NoiseSuppressor.isAvailable()) ns = NoiseSuppressor.create(rec.audioSessionId)?.apply { enabled = true }
        } catch (_: Exception) {}

        val minOut = AudioTrack.getMinBufferSize(RECV_RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
        track = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
            .setAudioFormat(AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(RECV_RATE)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
            .setBufferSizeInBytes(maxOf(minOut, RECV_RATE))
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
        track?.play()

        micThread = Thread({
            val buf = ByteArray(CHUNK)
            try { rec.startRecording() } catch (_: Exception) { return@Thread }
            while (running) {
                val n = rec.read(buf, 0, buf.size)
                if (n > 0) {
                    if (!isPlaying) JarvisBus.level.value = rms(buf, n) * 0.6f
                    onMic(buf, n)
                }
            }
        }, "jarvis-mic").apply { start() }

        playThread = Thread({
            var idleSince = 0L
            while (running) {
                val chunk = playQueue.poll(80, TimeUnit.MILLISECONDS)
                if (chunk != null) {
                    isPlaying = true
                    idleSince = 0L
                    JarvisBus.level.value = rms(chunk, chunk.size)
                    track?.write(chunk, 0, chunk.size)
                } else if (isPlaying) {
                    // Kuyruk bosaldi; AudioTrack tamponundaki son parcanin da
                    // calinmasi icin kisa bir kuyruk payi birak (yankiyi onler).
                    if (idleSince == 0L) idleSince = System.currentTimeMillis()
                    if (System.currentTimeMillis() - idleSince > 350) {
                        isPlaying = false
                        JarvisBus.level.value = 0f
                        onPlaybackIdle()
                    }
                }
            }
        }, "jarvis-play").apply { start() }
    }

    fun play(pcm: ByteArray) { playQueue.offer(pcm) }

    /** Kesinti: kuyruktaki sesi at, caliniyorsa hemen sustur. */
    fun flush() {
        playQueue.clear()
        try { track?.pause(); track?.flush(); track?.play() } catch (_: Exception) {}
    }

    fun hasPendingAudio(): Boolean = playQueue.isNotEmpty() || isPlaying

    private fun rms(buf: ByteArray, n: Int): Float {
        var sum = 0L
        var count = 0
        var i = 0
        while (i + 1 < n) {
            val s = (buf[i].toInt() and 0xff) or (buf[i + 1].toInt() shl 8)
            sum += abs(s.toShort().toInt())
            count++
            i += 8
        }
        if (count == 0) return 0f
        return min(1f, (sum.toFloat() / count) / 6000f)
    }

    fun stop() {
        running = false
        try { micThread?.join(500) } catch (_: Exception) {}
        try { playThread?.join(500) } catch (_: Exception) {}
        try { record?.stop() } catch (_: Exception) {}
        record?.release(); record = null
        aec?.release(); aec = null
        ns?.release(); ns = null
        try { track?.stop() } catch (_: Exception) {}
        track?.release(); track = null
        playQueue.clear()
        isPlaying = false
    }
}
