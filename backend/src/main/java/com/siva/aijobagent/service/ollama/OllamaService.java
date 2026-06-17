package com.siva.aijobagent.service.ollama;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import okhttp3.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
@Slf4j
public class OllamaService {

    @Value("${ollama.base-url}")
    private String baseUrl;

    @Value("${ollama.model.default}")
    private String defaultModel;

    private final OkHttpClient client = new OkHttpClient.Builder()
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(180, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .build();

    private final ObjectMapper mapper = new ObjectMapper();

    public String generate(String prompt) {
        return generate(prompt, defaultModel);
    }

    public String generate(String prompt, String model) {
        try {
            log.info("Sending generation request to local Ollama. Model: {}, Prompt Length: {}", model, prompt.length());
            Map<String, Object> reqMap = new HashMap<>();
            reqMap.put("model", model);
            reqMap.put("prompt", prompt);
            reqMap.put("stream", false);

            String jsonPayload = mapper.writeValueAsString(reqMap);

            RequestBody body = RequestBody.create(jsonPayload, MediaType.parse("application/json"));
            Request request = new Request.Builder()
                    .url(baseUrl + "/api/generate")
                    .post(body)
                    .build();

            try (Response response = client.newCall(request).execute()) {
                if (!response.isSuccessful()) {
                    log.error("Ollama API failed with status code: {}", response.code());
                    return "AI Generation is offline. Ensure Ollama is running (`ollama serve`).";
                }

                String responseBody = response.body().string();
                JsonNode rootNode = mapper.readTree(responseBody);
                return rootNode.get("response").asText().trim();
            }
        } catch (IOException e) {
            log.error("Failed to communicate with local Ollama service: {}", e.getMessage());
            return "Local AI Service Error: " + e.getMessage();
        }
    }

    public boolean isAvailable() {
        try {
            Request request = new Request.Builder()
                    .url(baseUrl + "/api/tags")
                    .get()
                    .build();
            try (Response response = client.newCall(request).execute()) {
                return response.isSuccessful();
            }
        } catch (Exception e) {
            return false;
        }
    }
}
