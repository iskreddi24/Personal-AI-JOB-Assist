package com.siva.aijobagent.scheduler;

import com.siva.aijobagent.agent.MultiAgentOrchestrator;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import java.util.Optional;

@Component
@RequiredArgsConstructor
@Slf4j
public class JobSearchScheduler {

    private final UserRepository userRepository;
    private final MultiAgentOrchestrator orchestrator;

    // Run every 60 minutes
    @Scheduled(fixedRateString = "${app.job.search.interval.minutes}000 * 60")
    public void runHourlyJobMatchingAgent() {
        log.info("Cron Job Search Scheduler triggered. scanning boards for Induri Siva Krishna Reddy...");
        
        // Find default admin user profile
        Optional<User> admin = userRepository.findById(1L);
        if (admin.isPresent()) {
            try {
                orchestrator.executeFullJobAgentCicle(admin.get());
            } catch (Exception e) {
                log.warn("Auto match worker cycle deferred: {}", e.getMessage());
            }
        } else {
            log.info("No active administrative users are stored. Scheduler idling.");
        }
    }
}
