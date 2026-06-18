package com.siva.aijobagent.dto;

import lombok.*;
import java.util.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DashboardStats {
    private Integer totalApplications;
    private Integer applied;
    private Integer interviews;
    private Integer assessment;
    private Integer rejected;
    private Integer offers;
    private Integer pending;
    private List<TrendData> trend;
    private List<ScoreDistribution> scoreDistribution;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class TrendData {
        private String name;
        private Integer applied;
        private Integer interviews;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ScoreDistribution {
        private String score;
        private Integer jobs;
    }
}