package com.siva.aijobagent.service;

import com.siva.aijobagent.dto.UserDTO;
import com.siva.aijobagent.entity.User;
import com.siva.aijobagent.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.siva.aijobagent.exception.ResourceNotFoundException;

@Service
@Slf4j
@Transactional
public class UserService {
    
    @Autowired
    private UserRepository userRepository;
    
    @Autowired
    private PasswordEncoder passwordEncoder;
    
    public UserDTO getUserById(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        return convertToDTO(user);
    }
    
    public UserDTO getUserByEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
        return convertToDTO(user);
    }
    
    public UserDTO createUser(String email, String password, String name, String phone, 
                             String preferredLocation, Integer expectedSalary, Boolean preferRemote) {
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("User already exists with email: " + email);
        }
        
        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode(password))
                .name(name)
                .phone(phone)
                .preferredLocation(preferredLocation)
                .expectedSalary(expectedSalary)
                .preferredRole("Java Full Stack Developer")
                .preferRemote(preferRemote)
                .build();
        
        User savedUser = userRepository.save(user);
        log.info("User created successfully: {}", email);
        return convertToDTO(savedUser);
    }
    
    public UserDTO updateUser(Long id, String phone, String preferredLocation, Integer expectedSalary, Boolean preferRemote) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + id));
        
        if (phone != null) user.setPhone(phone);
        if (preferredLocation != null) user.setPreferredLocation(preferredLocation);
        if (expectedSalary != null) user.setExpectedSalary(expectedSalary);
        if (preferRemote != null) user.setPreferRemote(preferRemote);
        
        User updatedUser = userRepository.save(user);
        log.info("User updated successfully: {}", id);
        return convertToDTO(updatedUser);
    }
    
    public boolean validatePassword(String rawPassword, String encodedPassword) {
        return passwordEncoder.matches(rawPassword, encodedPassword);
    }
    
    private UserDTO convertToDTO(User user) {
        return UserDTO.builder()
                .id(user.getId())
                .email(user.getEmail())
                .name(user.getName())
                .phone(user.getPhone())
                .preferredLocation(user.getPreferredLocation())
                .expectedSalary(user.getExpectedSalary())
                .preferredRole(user.getPreferredRole())
                .preferRemote(user.getPreferRemote())
                .createdAt(user.getCreatedAt())
                .build();
    }
}