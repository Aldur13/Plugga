package com.aldur13.plugga

import java.net.URI

/**
 * Only the published Plugga HTTPS origin may stay inside the app's WebView.
 * Navigation is additionally restricted to the app's path prefix.
 */
internal object SitePolicy {
    private const val HOST = "aldur13.github.io"
    private const val APP_PATH = "/Plugga"

    fun isAllowedOrigin(url: String): Boolean {
        return try {
            val uri = URI(url)
            uri.scheme.equals("https", ignoreCase = true) &&
                uri.host.equals(HOST, ignoreCase = true) &&
                (uri.port == -1 || uri.port == 443) &&
                uri.rawUserInfo == null
        } catch (_: Exception) {
            false
        }
    }

    fun isAllowed(url: String): Boolean {
        return try {
            val uri = URI(url)
            val path = uri.rawPath ?: return false
            isAllowedOrigin(url) &&
                (path == APP_PATH || path.startsWith("$APP_PATH/"))
        } catch (_: Exception) {
            false
        }
    }
}
