package com.aldur13.plugga

import java.net.URI

/**
 * Only the published Plugga site may stay inside the app's WebView.
 * External web links are handed to the user's browser.
 */
internal object SitePolicy {
    private const val HOST = "aldur13.github.io"
    private const val APP_PATH = "/Plugga"

    fun isAllowed(url: String): Boolean {
        return try {
            val uri = URI(url)
            val path = uri.rawPath ?: return false
            uri.scheme.equals("https", ignoreCase = true) &&
                uri.host.equals(HOST, ignoreCase = true) &&
                (uri.port == -1 || uri.port == 443) &&
                uri.rawUserInfo == null &&
                (path == APP_PATH || path.startsWith("$APP_PATH/"))
        } catch (_: Exception) {
            false
        }
    }
}
