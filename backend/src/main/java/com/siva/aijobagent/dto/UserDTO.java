package com.siva.aijobagent.dto;

import lombok.*;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserDTO {
    private Long id;
    private String email;
    private String name;
    private String phone;
    private String preferredLocation;
    private Integer expectedSalary;
    private String preferredRole;
    private Boolean preferRemote;
    private LocalDateTime createdAt;
}