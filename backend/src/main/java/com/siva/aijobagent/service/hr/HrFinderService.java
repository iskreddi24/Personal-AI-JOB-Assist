package com.siva.aijobagent.service.hr;

import com.siva.aijobagent.entity.Job;
import com.siva.aijobagent.service.ollama.OllamaService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class HrFinderService {

    private final OllamaService ollamaService;

    public String findPublicHringManagerDetails(Job job) {
        // Scrapes public LinkedIn or company directories when connected (simulated with AI recommendations)
        String company = job.getCompany();
        String prompt = String.format("""
                Identify likely hiring managers, Talent Acquisition Specialists, or engineering leads responsible for recruitment at %s.
                Suggest 2 specific public directories or recruiter standard emails (using company patterns like hr@company.com or talent@company.com).
                Draft a brief, highly magnetic personal outreach connection note (under 300 characters) designed for LinkedIn.
                
                Format the answer with:
                1. RECRUITING TEAM CONTATCS:
                2. RECOMMENDED OUTREACH NOTE:
                
                No chit-chat.
                """,
                company);

        return ollamaService.generate(prompt);
    }
}
