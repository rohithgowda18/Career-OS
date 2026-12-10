package com.eventtracker.messaging;

import com.eventtracker.config.RabbitMQConfig;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

import java.util.Map;

@Slf4j
@Component
public class UserEventListener {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    public UserEventListener(ObjectProvider<JavaMailSender> mailSenderProvider) {
        this.mailSender = mailSenderProvider.getIfAvailable();
    }

    @RabbitListener(queues = RabbitMQConfig.USER_REGISTERED_QUEUE)
    public void handleUserRegistered(Map<String, Object> event) {
        try {
            String email = String.valueOf(event.getOrDefault("email", "")).trim();
            String displayName = String.valueOf(event.getOrDefault("displayName", "")).trim();
            Object userIdObj = event.get("userId");

            if (email.isEmpty()) {
                log.warn("[Async RabbitMQ] Received user.registered event without email: {}", event);
                return;
            }

            String name = displayName.isEmpty() ? email.split("@")[0] : displayName;
            log.info("[Async RabbitMQ] Received user.registered event for userId={} ({})", userIdObj, email);

            if (mailSender != null && mailUsername != null && !mailUsername.isBlank()) {
                SimpleMailMessage message = new SimpleMailMessage();
                message.setFrom(mailUsername);
                message.setTo(email);
                message.setSubject("Welcome to Career OS!");
                message.setText(
                        "Hi " + name + ",\n\n" +
                        "Welcome to Career OS! Your account is ready.\n" +
                        "Start tracking your applications, placements, skills, and daily routines.\n\n" +
                        "Best regards,\nCareer OS Team"
                );
                mailSender.send(message);
                log.info("[Async RabbitMQ] Sent Welcome Email via SMTP to {}", email);
            } else {
                log.info("[Async RabbitMQ] Welcome Email prepared for {} (name='{}'). Set MAIL_USERNAME & MAIL_PASSWORD to send via live SMTP.", email, name);
            }
        } catch (Exception e) {
            log.error("[Async RabbitMQ] Failed to send welcome email for event {}: {}", event, e.getMessage());
        }
    }
}
