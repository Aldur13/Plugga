package com.aldur13.plugga

import android.webkit.WebSettings
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.rule.ActivityTestRule
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class MainActivitySmokeTest {
    @get:Rule
    val activityRule = ActivityTestRule(MainActivity::class.java)

    @Test
    fun loadsPluggaAndUsesTheExpectedWebViewSecuritySettings() {
        var title = ""
        var url = ""
        var javaScriptEnabled = false
        var domStorageEnabled = false
        var fileAccessEnabled = true
        var mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW

        val deadline = System.currentTimeMillis() + 90_000
        while (System.currentTimeMillis() < deadline) {
            activityRule.runOnUiThread {
                val webView = activityRule.activity.webView
                title = webView.title.orEmpty()
                url = webView.url.orEmpty()
                javaScriptEnabled = webView.settings.javaScriptEnabled
                domStorageEnabled = webView.settings.domStorageEnabled
                fileAccessEnabled = webView.settings.allowFileAccess
                mixedContentMode = webView.settings.mixedContentMode
            }
            if (title.contains("Plugga", ignoreCase = true)) break
            Thread.sleep(500)
        }

        assertTrue("The published Plugga page did not finish loading. Last URL: $url", title.contains("Plugga", ignoreCase = true))
        assertTrue("Unexpected WebView URL: $url", url.startsWith(MainActivity.HOME_URL))
        assertTrue("JavaScript must be enabled for the web app", javaScriptEnabled)
        assertTrue("DOM storage must be enabled for account and progress storage", domStorageEnabled)
        assertFalse("Local file access must remain disabled", fileAccessEnabled)
        assertEquals("Mixed content must be blocked", WebSettings.MIXED_CONTENT_NEVER_ALLOW, mixedContentMode)
    }
}
