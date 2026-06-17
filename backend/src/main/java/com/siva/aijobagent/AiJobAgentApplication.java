package com.siva.aijobagent;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class AiJobAgentApplication {
    public static void main(String[] args) {
        SpringApplication.run(AiJobAgentApplication.class, args);
    }
}
