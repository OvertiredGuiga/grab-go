package com.airqr.mobile

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.util.concurrent.Executors

/**
 * Optical-only native file chooser. The app has no INTERNET permission and never
 * downloads, uploads, caches a source file or auto-opens a received file.
 */
class MainActivity : FlutterActivity() {
    private val worker = Executors.newSingleThreadExecutor()
    private data class Pending(val result: MethodChannel.Result, val bytes: ByteArray?)
    private var pending: Pending? = null
    private val maxFile = 2 * 1024 * 1024
    private val pickCode = 42001
    private val saveCode = 42002

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "dev.grabbygo.optical/documents")
            .setMethodCallHandler { call, result ->
                if (pending != null) {
                    result.error("busy", "There is already a document dialog open.", null)
                    return@setMethodCallHandler
                }
                when (call.method) {
                    "open" -> launch(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                        putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }, pickCode, Pending(result, null))
                    "save" -> {
                        val bytes = call.argument<ByteArray>("bytes")
                        val name = call.argument<String>("name")
                        if (bytes == null || bytes.size > maxFile || name.isNullOrBlank() ||
                            name == "." || name == ".." || name.toByteArray(Charsets.UTF_8).size > 160 ||
                            name.any { it == '/' || it == '\\' || it.isISOControl() }) {
                            result.error("bad_file", "Invalid save request.", null)
                            return@setMethodCallHandler
                        }
                        launch(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "application/octet-stream"
                            putExtra(Intent.EXTRA_LOCAL_ONLY, true)
                            putExtra(Intent.EXTRA_TITLE, name)
                            addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                        }, saveCode, Pending(result, bytes))
                    }
                    else -> result.notImplemented()
                }
            }
    }

    @Suppress("DEPRECATION")
    private fun launch(intent: Intent, code: Int, operation: Pending) {
        pending = operation
        try {
            startActivityForResult(intent, code)
        } catch (_: Exception) {
            pending = null
            operation.result.error("picker", "The Android document dialog could not be opened.", null)
        }
    }

    @Suppress("DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != pickCode && requestCode != saveCode) return
        val operation = pending ?: return
        val uri = data?.data
        if (resultCode != Activity.RESULT_OK || uri == null) {
            pending = null
            operation.result.success(null)
            return
        }
        if (uri.scheme != "content") {
            pending = null
            operation.result.error("picker", "Unsupported Android document provider.", null)
            return
        }
        worker.execute {
            try {
                val response = if (requestCode == pickCode && operation.bytes == null) {
                    readLocal(uri)
                } else if (requestCode == saveCode && operation.bytes != null) {
                    val output = contentResolver.openOutputStream(uri, "w") ?: throw IOException()
                    output.use { it.write(operation.bytes); it.flush() }
                    true
                } else throw IOException()
                runOnUiThread {
                    if (pending === operation && !isDestroyed) {
                        pending = null
                        operation.result.success(response)
                    }
                }
            } catch (_: Exception) {
                runOnUiThread {
                    if (pending === operation && !isDestroyed) {
                        pending = null
                        operation.result.error("io", "Could not read or save the local file within the limit.", null)
                    }
                }
            }
        }
    }

    private fun readLocal(uri: Uri): Map<String, Any> {
        var name = "download.bin"
        var declared = -1L
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIndex = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (nameIndex >= 0) name = cursor.getString(nameIndex)?.take(512) ?: name
                if (sizeIndex >= 0 && !cursor.isNull(sizeIndex)) declared = cursor.getLong(sizeIndex)
            }
        }
        if (declared > maxFile) throw IOException()
        val input = contentResolver.openInputStream(uri) ?: throw IOException()
        val result = ByteArrayOutputStream(if (declared >= 0 && declared <= 8192) declared.toInt() else 8192)
        input.use {
            val buffer = ByteArray(8192)
            var used = 0
            while (true) {
                val n = it.read(buffer, 0, minOf(buffer.size, maxFile - used + 1))
                if (n == -1) break
                if (n <= 0 || used + n > maxFile) throw IOException()
                result.write(buffer, 0, n)
                used += n
            }
        }
        return mapOf("name" to name, "bytes" to result.toByteArray())
    }

    override fun onDestroy() {
        pending?.result?.success(null)
        pending = null
        worker.shutdownNow()
        super.onDestroy()
    }
}
