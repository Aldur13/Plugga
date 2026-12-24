package com.aldur13.plugga

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SitePolicyTest {
    @Test
    fun acceptsThePublishedAppAndItsSubpages() {
        assertTrue(SitePolicy.isAllowed("https://aldur13.github.io/Plugga/"))
        assertTrue(SitePolicy.isAllowed("https://aldur13.github.io/Plugga/geografi/"))
        assertTrue(SitePolicy.isAllowed("https://aldur13.github.io/Plugga?from=android"))
        assertTrue(SitePolicy.isAllowed("https://aldur13.github.io:443/Plugga/"))
    }

    @Test
    fun rejectsOtherOriginsAndPaths() {
        assertFalse(SitePolicy.isAllowed("http://aldur13.github.io/Plugga/"))
        assertFalse(SitePolicy.isAllowed("https://aldur13.github.io.evil.example/Plugga/"))
        assertFalse(SitePolicy.isAllowed("https://evil.example/Plugga/"))
        assertFalse(SitePolicy.isAllowed("https://aldur13.github.io/other/"))
        assertFalse(SitePolicy.isAllowed("https://aldur13.github.io:8443/Plugga/"))
        assertFalse(SitePolicy.isAllowed("https://user@aldur13.github.io/Plugga/"))
        assertFalse(SitePolicy.isAllowed("javascript:alert(1)"))
        assertFalse(SitePolicy.isAllowed("not a URL"))
    }

    @Test
    fun acceptsOnlyTheTrustedHttpsOriginForMicrophonePrompts() {
        assertTrue(SitePolicy.isAllowedOrigin("https://aldur13.github.io"))
        assertTrue(SitePolicy.isAllowedOrigin("https://aldur13.github.io:443"))
        assertFalse(SitePolicy.isAllowedOrigin("http://aldur13.github.io"))
        assertFalse(SitePolicy.isAllowedOrigin("https://aldur13.github.io.evil.example"))
        assertFalse(SitePolicy.isAllowedOrigin("https://evil.example"))
        assertFalse(SitePolicy.isAllowedOrigin("https://user@aldur13.github.io"))
    }
}
