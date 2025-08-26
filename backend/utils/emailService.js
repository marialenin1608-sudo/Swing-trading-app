import nodemailer from 'nodemailer';

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransporter({
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }

  async sendWelcomeEmail(user) {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: 'Bienvenido a Análisis de Swing Trading',
      html: `
        <h1>Bienvenido a nuestra plataforma</h1>
        <p>Hola ${user.name},</p>
        <p>Te damos la bienvenida a nuestra plataforma de análisis de swing trading.</p>
        <p>Tu plan actual es: <strong>${user.plan}</strong></p>
        ${user.plan !== 'free' ? `
          <p>Para activar tu suscripción, por favor realiza el pago según las instrucciones en tu panel de usuario.</p>
        ` : ''}
        <p>¡Gracias por unirte!</p>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log('Email de bienvenida enviado a:', user.email);
    } catch (error) {
      console.error('Error enviando email de bienvenida:', error);
    }
  }

  async sendPaymentConfirmation(user, payment) {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: 'Confirmación de Pago - Análisis de Swing Trading',
      html: `
        <h1>Confirmación de Pago</h1>
        <p>Hola ${user.name},</p>
        <p>Hemos recibido tu pago de <strong>$${payment.amount}</strong> por el plan ${payment.plan}.</p>
        <p>Referencia: ${payment.reference}</p>
        <p>Tu suscripción ha sido activada y ahora tienes acceso completo a todas las funciones.</p>
        <p>¡Gracias por tu confianza!</p>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log('Email de confirmación de pago enviado a:', user.email);
    } catch (error) {
      console.error('Error enviando email de confirmación:', error);
    }
  }

  async sendNewSignalNotification(user, signal) {
    if (user.plan === 'free') return; // No notificar a usuarios free

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: `Nueva señal de trading: ${signal.symbol}`,
      html: `
        <h1>Nueva Señal de Trading</h1>
        <p>Hola ${user.name},</p>
        <p>Hemos detectado una nueva señal para ${signal.symbol}:</p>
        <ul>
          <li>Patrón: ${signal.pattern}</li>
          <li>Entrada: $${signal.entry}</li>
          <li>Objetivo: $${signal.target}</li>
          <li>Stop: $${signal.stop}</li>
          <li>Score: ${signal.score}/100</li>
        </ul>
        <p>Inicia sesión en la plataforma para ver el análisis completo.</p>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      console.log('Notificación de señal enviada a:', user.email);
    } catch (error) {
      console.error('Error enviando notificación de señal:', error);
    }
  }
}

export default new EmailService();