import * as React from "react";
import { Body, Button, Container, Head, Heading, Html, Preview, Text } from "@react-email/components";

import type { TemplateEntry } from "./registry";

type AccessInvitationProps = {
  name?: string;
  patientName?: string;
  activationUrl?: string;
  accessLevel?: string;
  profileLabel?: string;
  recipientEmail?: string;
  invitationCode?: string;
};

function AccessInvitation({
  name = "Hola",
  patientName = "una persona",
  activationUrl = "https://appteacoge.teacoge.org",
  accessLevel = "Solo ver",
  profileLabel = "Usuario",
  recipientEmail = "",
  invitationCode = "",
}: AccessInvitationProps) {
  return (
    <Html lang="es" dir="ltr">
      <Head />
      <Preview>Activa tu acceso a TEAcoge antes de 24 horas</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>TEAcoge</Text>
          <Heading style={heading}>Te han invitado a TEAcoge</Heading>
          <Text style={text}>{name}, te han invitado a acceder a {patientName}. Tu cuenta se creará únicamente cuando abras este enlace y establezcas tu contraseña.</Text>
          <Text style={details}>Correo invitado: {recipientEmail}<br />Persona: {patientName}<br />Perfil: {profileLabel}<br />Permiso: {accessLevel}<br />Código: {invitationCode}</Text>
          <Button href={activationUrl} style={button}>Crear contraseña y activar cuenta</Button>
          <Text style={notice}>Este enlace es válido durante 24 horas. La cuenta permanecerá inactiva hasta que abras el enlace y establezcas tu contraseña inicial.</Text>
          <Text style={notice}>Este buzón se utiliza únicamente para enviar avisos y no recibe ni contesta correos.</Text>
        </Container>
      </Body>
    </Html>
  );
}

export const template = {
  component: AccessInvitation,
  subject: (data: Record<string, any>) => `TEAcoge · ${data["patientName"] ?? "Invitación"} · código ${data["invitationCode"] ?? "nuevo"}`,
  displayName: "Invitación de acceso",
  previewData: {
    name: "María",
    patientName: "Álex",
    activationUrl: "https://appteacoge.teacoge.org/invitacion?code=123456",
    accessLevel: "Edición",
    profileLabel: "Terapeuta",
    recipientEmail: "maria@example.com",
    invitationCode: "123456",
  },
} satisfies TemplateEntry;

const main = { backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif", color: "#172033" };
const container = { margin: "0 auto", maxWidth: "560px", padding: "32px 24px" };
const brand = { color: "#123e67", fontSize: "18px", fontWeight: "700", margin: "0 0 24px" };
const heading = { color: "#123e67", fontSize: "28px", lineHeight: "1.2", margin: "0 0 20px" };
const text = { fontSize: "16px", lineHeight: "1.6", margin: "0 0 16px" };
const details = { backgroundColor: "#eef5f8", fontSize: "15px", lineHeight: "1.7", padding: "14px 16px", margin: "0 0 24px" };
const button = { backgroundColor: "#123e67", color: "#ffffff", fontSize: "16px", fontWeight: "700", padding: "13px 20px", textDecoration: "none" };
const notice = { color: "#526173", fontSize: "13px", lineHeight: "1.55", margin: "22px 0 0" };