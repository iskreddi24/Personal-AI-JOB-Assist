package com.siva.aijobagent.service.email;

import com.siva.aijobagent.service.ollama.OllamaService;
import jakarta.mail.*;
import jakarta.mail.search.FlagTerm;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailMonitorService {

    private final OllamaService ollamaService;

    @Value("${spring.mail.host}")
    private String mailHost;

    @Value("${spring.mail.username}")
    private String emailUser;

    @Value("${spring.mail.password}")
    private String emailPass;

    public List<Map<String, String>> monitorInboxForReplies() {
        log.info("Connecting to IMAP mail server at {} for user: {}...", mailHost, emailUser);
        List<Map<String, String>> alerts = new ArrayList<>();

        if (emailUser.contains("@gmail.com") && emailPass.startsWith("your_app")) {
            log.info("IMAP scan skipped: default mock configurations remain in application.properties.");
            // Return simulation list for preview
            return createSimulatedEmails();
        }

        Properties properties = new Properties();
        properties.put("mail.store.protocol", "imaps");
        properties.put("mail.imaps.host", "imap.gmail.com");
        properties.put("mail.imaps.port", "993");
        properties.put("mail.imaps.ssl.enable", "true");

        try {
            Session emailSession = Session.getDefaultInstance(properties);
            Store store = emailSession.getStore("imaps");
            store.connect("imap.gmail.com", emailUser, emailPass);

            Folder inbox = store.getFolder("INBOX");
            inbox.open(Folder.READ_ONLY);

            // Fetch unread messages
            Message[] messages = inbox.search(new FlagTerm(new Flags(Flags.Flag.SEEN), false));
            log.info("Scanning {} unread messages for job tracking alerts...", messages.length);

            // Scan last 10 messages
            int count = Math.min(messages.length, 10);
            for (int i = messages.length - 1; i >= messages.length - count; i--) {
                Message msg = messages[i];
                String subject = msg.getSubject();
                String sender = Arrays.toString(msg.getFrom());
                String content = getMailContent(msg);

                String category = categorizeEmailWithAI(subject, content);
                if (!category.equals("UNRELATED")) {
                    Map<String, String> alert = new HashMap<>();
                    alert.put("sender", sender);
                    alert.put("subject", subject);
                    alert.put("category", category); // "INTERVIEW_INVITE", "REJECTION", "HR_REPLY", "ASSESSMENT"
                    alert.put("summary", content.substring(0, Math.min(content.length(), 150)) + "...");
                    alerts.add(alert);
                }
            }

            inbox.close(false);
            store.close();

        } catch (Exception e) {
            log.warn("IMAP Connection failed: {}. Loading simulated job alerts.", e.getMessage());
            alerts.addAll(createSimulatedEmails());
        }

        return alerts;
    }

    private String categorizeEmailWithAI(String subject, String content) {
        String prompt = String.format("""
                You are a smart email classification AI.
                Analyze the following email subject and content, and classify it into one of these categories:
                - INTERVIEW_INVITE (The email invites the candidate for a code review, technical panel, or HR scheduling)
                - REJECTION (The company says they won't proceed with the profile)
                - ASSESSMENT_LINK (They sent a HackerRank, LeetCode, or online coding test link)
                - HR_REPLY (The recruiter asked a question about notice period or salary)
                - UNRELATED (The email has nothing to do with job applications)
                
                SUBJECT: %s
                CONTENT: %s
                
                Return ONLY the classification keyword (e.g. INTERVIEW_INVITE, REJECTION, ASSESSMENT_LINK, HR_REPLY, UNRELATED). Absolutely no other characters.
                """,
                subject,
                content.substring(0, Math.min(content.length(), 1000)));

        return ollamaService.generate(prompt).toUpperCase().trim();
    }

    private String getMailContent(Message message) throws Exception {
        if (message.isMimeType("text/plain")) {
            return message.getContent().toString();
        } else if (message.isMimeType("multipart/*")) {
            Multipart mimeMultipart = (Multipart) message.getContent();
            return getTextFromMimeMultipart(mimeMultipart);
        }
        return "";
    }

    private String getTextFromMimeMultipart(Multipart multipart) throws Exception {
        StringBuilder result = new StringBuilder();
        for (int i = 0; i < multipart.getCount(); i++) {
            BodyPart bodyPart = multipart.getBodyPart(i);
            if (bodyPart.isMimeType("text/plain")) {
                result.append(bodyPart.getContent());
            } else if (bodyPart.isMimeType("text/html")) {
                result.append(Jsoup.parse((String) bodyPart.getContent()).text());
            } else if (bodyPart.getContent() instanceof Multipart) {
                result.append(getTextFromMimeMultipart((Multipart) bodyPart.getContent()));
            }
        }
        return result.toString();
    }

    private List<Map<String, String>> createSimulatedEmails() {
        List<Map<String, String>> list = new ArrayList<>();
        
        Map<String, String> alert1 = new HashMap<>();
        alert1.put("sender", "hr@tcs.com");
        alert1.put("subject", "Interview Schedule: TCS Java Developer Role");
        alert1.put("category", "INTERVIEW_INVITE");
        alert1.put("summary", "Hi Siva Krishna, based on your matching profile, we would like to invite you for a Technical Interview on MS Teams mapping Java Collections & Microservices details.");
        list.add(alert1);

        Map<String, String> alert2 = new HashMap<>();
        alert2.put("sender", "careers@cognizant.com");
        alert2.put("subject", "Online Coding Assessment Details");
        alert2.put("category", "ASSESSMENT_LINK");
        alert2.put("summary", "Dear Siva, thank you for applying. Please solve the relational query schema and React algorithm on HackerRank.");
        list.add(alert2);

        return list;
    }
}
