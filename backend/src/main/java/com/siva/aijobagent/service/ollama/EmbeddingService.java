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
public class EmbeddingService {

    @Value("${ollama.base-url}")
    private String baseUrl;

    @Value("${ollama.model.embeddings}")
    private String embeddingsModel;

    private final OkHttpClient client = new OkHttpClient.Builder()
            .connectTimeout(30, TimeUnit.SECONDS)
            .readTimeout(60, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .build();

    private final ObjectMapper mapper = new ObjectMapper();

    public double[] getEmbedding(String text) {
        try {
            Map<String, Object> reqMap = new HashMap<>();
            reqMap.put("model", embeddingsModel);
            reqMap.put("prompt", text);

            String jsonPayload = mapper.writeValueAsString(reqMap);

            RequestBody body = RequestBody.create(jsonPayload, MediaType.parse("application/json"));
            Request request = new Request.Builder()
                    .url(baseUrl + "/api/embeddings")
                    .post(body)
                    .build();

            try (Response response = client.newCall(request).execute()) {
                if (!response.isSuccessful()) {
                    log.warn("Embedding generation failed with status: {}. Falling back to cosine math.", response.code());
                    return new double[0];
                }

                String responseBody = response.body().string();
                JsonNode rootNode = mapper.readTree(responseBody);
                JsonNode embeddingNode = rootNode.get("embedding");

                if (embeddingNode != null && embeddingNode.isArray()) {
                    double[] result = new double[embeddingNode.size()];
                    for (int i = 0; i < embeddingNode.size(); i++) {
                        result[i] = embeddingNode.get(i).asDouble();
                    }
                    return result;
                }
            }
        } catch (IOException e) {
            log.error("Failed to generate local embeddings via Ollama: {}", e.getMessage());
        }
        return new double[0];
    }

    public double calculateCosineSimilarity(double[] vec1, double[] vec2) {
        if (vec1 == null || vec2 == null || vec1.length == 0 || vec2.length == 0 || vec1.length != vec2.length) {
            return 0.0;
        }
        double dotProduct = 0.0;
        double normA = 0.0;
        double normB = 0.0;
        for (int i = 0; i < vec1.length; i++) {
            dotProduct += vec1[i] * vec2[i];
            normA += vec1[i] * vec1[i];
            normB += vec2[i] * vec2[i];
        }
        if (normA == 0.0 || normB == 0.0) {
            return 0.0;
        }
        return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    }
}
