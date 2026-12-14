package com.jarvis.android.tools

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.wifi.WifiManager
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.StatFs
import java.io.File
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

/** actions/sys_info.py karsiligi — telefon icin. */
object SysInfo {
    private val TR = Locale("tr", "TR")

    fun run(ctx: Context, queryIn: String?): String {
        val q = (queryIn ?: "all").lowercase(TR).trim()
        val r = mutableListOf<String>()
        if (q in setOf("battery", "pil", "all")) r.add(battery(ctx))
        if (q in setOf("cpu", "işlemci", "islemci", "all")) r.add(cpu())
        if (q in setOf("ram", "bellek", "memory", "all")) r.add(ram(ctx))
        if (q in setOf("disk", "depolama", "storage", "all")) r.add(disk())
        if (q in setOf("time", "saat", "zaman", "all"))
            r.add("Saat: " + LocalDateTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss")))
        if (q in setOf("date", "tarih", "all"))
            r.add("Tarih: " + LocalDateTime.now().format(DateTimeFormatter.ofPattern("d MMMM yyyy, EEEE", TR)))
        if (q in setOf("network", "ağ", "ag", "wifi", "all")) r.add(network(ctx))
        if (r.isEmpty()) r.add("Bilinmeyen sorgu: $q. battery/cpu/ram/disk/time/date/network/all kullanin.")
        return r.joinToString("\n")
    }

    private fun battery(ctx: Context): String {
        val bm = ctx.getSystemService(BatteryManager::class.java)
        val pct = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        val st = ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val plugged = (st?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0
        val temp = (st?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1) ?: -1)
        var extra = ""
        if (plugged && Build.VERSION.SDK_INT >= 28) {
            val left = bm.computeChargeTimeRemaining()
            if (left > 0) {
                val min = left / 60000
                extra = ", tam dolmasina ~${min / 60}s ${min % 60}dk"
            }
        }
        val tempStr = if (temp > 0) ", sicaklik ${temp / 10.0}°C" else ""
        return "Pil: %$pct — ${if (plugged) "Sarj oluyor" else "Pilde"}$extra$tempStr"
    }

    private fun cpu(): String {
        val cores = Runtime.getRuntime().availableProcessors()
        val freq = try {
            val f = File("/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq").readText().trim().toLong()
            ", ${f / 1000} MHz"
        } catch (_: Exception) { "" }
        val soc = if (Build.VERSION.SDK_INT >= 31) " ${Build.SOC_MANUFACTURER} ${Build.SOC_MODEL}".trimEnd() else ""
        return "CPU:$soc — $cores cekirdek$freq (${Build.SUPPORTED_ABIS.firstOrNull() ?: ""}). " +
            "Cihaz: ${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE}"
    }

    private fun ram(ctx: Context): String {
        val am = ctx.getSystemService(ActivityManager::class.java)
        val mi = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        val total = mi.totalMem / 1073741824.0
        val used = (mi.totalMem - mi.availMem) / 1073741824.0
        val pct = if (mi.totalMem > 0) (used / total * 100) else 0.0
        return String.format(Locale.US, "RAM: %.1fGB / %.1fGB kullanimda (%%%.0f)%s",
            used, total, pct, if (mi.lowMemory) " — bellek az!" else "")
    }

    private fun disk(): String {
        val s = StatFs(Environment.getDataDirectory().path)
        val total = s.totalBytes / 1073741824.0
        val free = s.availableBytes / 1073741824.0
        return String.format(Locale.US, "Depolama: %.1fGB kullanildi, %.1fGB bos (toplam %.1fGB)", total - free, free, total)
    }

    @Suppress("DEPRECATION")
    private fun network(ctx: Context): String {
        val cm = ctx.getSystemService(ConnectivityManager::class.java)
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return "Ag: Baglanti yok."
        val parts = mutableListOf<String>()
        when {
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> {
                var ssid = ""
                try {
                    val wm = ctx.applicationContext.getSystemService(WifiManager::class.java)
                    val s = wm.connectionInfo?.ssid?.trim('"') ?: ""
                    if (s.isNotEmpty() && s != "<unknown ssid>") ssid = " ($s)"
                } catch (_: Exception) {}
                parts.add("Wi-Fi$ssid")
            }
            caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> parts.add("Mobil veri")
            caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> parts.add("Ethernet")
            caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN) -> parts.add("VPN")
            else -> parts.add("Bilinmeyen ag")
        }
        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) parts.add("VPN acik")
        val internet = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
        parts.add(if (internet) "internet var" else "internet dogrulanamadi")
        val down = caps.linkDownstreamBandwidthKbps
        if (down > 0) parts.add("~${down / 1000} Mbps")
        return "Ag: " + parts.joinToString(", ")
    }
}
