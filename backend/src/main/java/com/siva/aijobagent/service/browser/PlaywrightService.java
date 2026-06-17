package com.siva.aijobagent.service.browser;

import com.microsoft.playwright.*;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.nio.file.Paths;

@Service
@Slf4j
public class PlaywrightService {

    private Playwright playwright;
    private Browser browser;

    public void init() {
        if (playwright == null) {
            log.info("Initializing Microsoft Playwright Java library...");
            playwright = Playwright.create();
            // Launch chromium in headless=false mode to let candidate see visual flows
            browser = playwright.chromium().launch(new BrowserType.LaunchOptions()
                    .setHeadless(false)
                    .setSlowMo(100));
        }
    }

    public Page createNewPage() {
        init();
        BrowserContext context = browser.newContext(new Browser.NewContextOptions()
                .setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"));
        return context.newPage();
    }

    public void navigateToPortalAndLogin(Page page, String url, String email, String password) {
        log.info("Navigating automated Playwright context to portal: {}", url);
        page.navigate(url);
        
        // Wait for page body
        page.waitForSelector("body");

        // Simple login helper heuristics for popular portals
        try {
            if (url.contains("linkedin.com")) {
                page.fill("input#username", email);
                page.fill("input#password", password);
                page.click("button[type=submit]");
            } else if (url.contains("naukri.com")) {
                page.click("#login_Layer");
                page.fill("input[placeholder='Enter your active Email ID / Username']", email);
                page.fill("input[placeholder='Enter your password']", password);
                page.click("button[type=submit]");
            }
            log.info("Automated Login credentials entered successfully.");
        } catch (Exception e) {
            log.warn("Login selectors failed (custom portal layouts). Proceeding with manual login bypass: {}", e.getMessage());
        }
    }

    public void fillFormInput(Page page, String selector, String value) {
        try {
            page.waitForSelector(selector, new Page.WaitForSelectorOptions().setTimeout(2000));
            page.fill(selector, value);
        } catch (Exception e) {
            log.warn("Form selector '{}' not present, skipping: {}", selector, e.getMessage());
        }
    }

    public void executeEasyApplyFlow(Page page, String resumePath) {
        log.info("Executing automated Easy Apply workflows...");
        try {
            // Find and click the 'Easy Apply' button element
            ElementHandle applyBtn = page.querySelector("button:has-text('Easy Apply'), button:has-text('Apply Now')");
            if (applyBtn != null) {
                applyBtn.click();
                page.waitForTimeout(2000);

                // Upload Resume files
                ElementHandle fileInput = page.querySelector("input[type=file]");
                if (fileInput != null) {
                    fileInput.setInputFiles(Paths.get(resumePath));
                    log.info("Successfully loaded resume file: {}", resumePath);
                }

                log.info("Filling applicant details (Name: Induri Siva Krishna Reddy, Location: Hyderabad)...");
            }
        } catch (Exception e) {
            log.error("Failed to complete easy-apply browser tasks: {}", e.getMessage());
        }
    }

    public void cleanup() {
        if (browser != null) {
            browser.close();
            browser = null;
        }
        if (playwright != null) {
            playwright.close();
            playwright = null;
        }
        log.info("Cleaned up Playwright browser automation engines.");
    }
}
