package ai.nodemode.formdeck

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL

object Files {
    private const val NAME_MAX = 120
    private const val BYTES_MAX = 235
    private const val CAP = 1L shl 30
    private val unsafe = Regex("[^\\p{L}\\p{M}\\p{N} ._()-]")
    private val reserved = Regex("(?i)(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9]) *(\\..*)?")
    val OPENED = setOf("fdec", "fsld", "pptx", "potx", "odp")
    private val ENDINGS = mapOf(
        "application/x-formdeck" to "fdec",
        "application/x-formsld" to "fsld",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation" to "pptx",
        "application/vnd.openxmlformats-officedocument.presentationml.template" to "potx",
        "application/vnd.oasis.opendocument.presentation" to "odp",
    )

    fun home(context: Context): File = File(context.filesDir, "formdeck").canonicalFile.apply { mkdirs() }

    fun displayName(context: Context, uri: Uri): String? = runCatching {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) cursor.getString(0) else null
        }
    }.getOrNull() ?: uri.lastPathSegment?.substringAfterLast('/')

    private fun capped(input: InputStream, target: File): Boolean {
        FileOutputStream(target).use { out ->
            val buffer = ByteArray(1 shl 16)
            var total = 0L
            while (true) {
                val read = input.read(buffer)
                if (read < 0) break
                total += read
                if (total > CAP) return false
                out.write(buffer, 0, read)
            }
        }
        return true
    }

    private fun free(folder: File, name: String): File {
        val stem = name.substringBeforeLast('.')
        val ending = name.substringAfterLast('.', "")
        var target = File(folder, name)
        var n = 2
        while (target.exists()) target = File(folder, if (ending.isEmpty()) "$stem ($n)" else "$stem ($n).$ending").also { n++ }
        return target
    }

    private fun fit(name: String): String {
        val dot = name.lastIndexOf('.')
        val tail = if (dot >= 0 && name.length - dot <= 9) name.substring(dot) else ""
        var stem = name.dropLast(tail.length).take(NAME_MAX - tail.length)
        while (stem.isNotEmpty() && (stem.last().isHighSurrogate() || (stem + tail).toByteArray().size > BYTES_MAX)) stem = stem.dropLast(1)
        val kept = (stem + tail).trim('.', ' ')
        return if (reserved.matches(kept)) "_$kept" else kept
    }

    fun bringIn(context: Context, uri: Uri, mime: String?): File? = runCatching {
        if (uri.scheme != "content") return null
        val given = displayName(context, uri)?.let { fit(unsafe.replace(it, "_").trim('.', ' ')) }.orEmpty()
        val typed = given.substringAfterLast('.', "").lowercase()
        val ending = if (typed in OPENED) typed else ENDINGS[mime?.lowercase()] ?: return null
        val stem = given.ifEmpty { "Shared.$ending" }
        val name = if (stem.lowercase().endsWith(".$ending")) stem else fit("$stem.$ending")
        val target = free(File(home(context), "Inbox").apply { mkdirs() }, name)
        val copied = context.contentResolver.openInputStream(uri)?.use { capped(it, target) }
        if (copied != true) {
            target.delete()
            return null
        }
        target
    }.getOrNull()

    fun fetch(context: Context, url: String, key: String, name: String): File? = runCatching {
        val connection = URL(url).openConnection() as HttpURLConnection
        connection.setRequestProperty("X-Formdeck-Window-Key", key)
        connection.instanceFollowRedirects = false
        try {
            if (connection.responseCode != 200) return null
            val clean = fit(unsafe.replace(name, "_").trim('.', ' ')).ifEmpty { "formdeck export" }
            val target = free(File(home(context), "Outbox").apply { mkdirs() }, clean)
            if (!connection.inputStream.use { capped(it, target) }) {
                target.delete()
                return null
            }
            target
        } finally {
            connection.disconnect()
        }
    }.getOrNull()

    fun keep(context: Context, name: String, bytes: ByteArray): File? = runCatching {
        val clean = fit(unsafe.replace(name, "_").trim('.', ' ')).ifEmpty { "formdeck export" }
        free(File(home(context), "Outbox").apply { mkdirs() }, clean).apply { writeBytes(bytes) }
    }.getOrNull()

    fun copyOut(context: Context, file: File, uri: Uri): Boolean = runCatching {
        context.contentResolver.openOutputStream(uri, "wt")?.use { out -> FileInputStream(file).use { it.copyTo(out) } } != null
    }.getOrDefault(false)
}
