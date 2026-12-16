"use client";

import React, { useRef, useState } from "react";
import { TransitionLink } from "@/components/TransitionProvider";

type FieldKey = "firstName" | "lastName" | "email" | "phone" | "message";

export function ContactForm() {
  const [values, setValues] = useState<Record<FieldKey, string>>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    message: "",
  });
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [status, setStatus] = useState<{ text: string; isError: boolean }>({
    text: "",
    isError: false,
  });
  const [socialNote, setSocialNote] = useState("");

  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const msgRef = useRef<HTMLTextAreaElement>(null);

  const validateField = (key: FieldKey, rawVal: string): string => {
    const val = rawVal.trim();
    switch (key) {
      case "firstName":
        return val ? "" : "Enter your first name.";
      case "lastName":
        return val ? "" : "Enter your last name.";
      case "email":
        if (!val) return "Enter your email address.";
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)
          ? ""
          : "Enter a valid email address (for example, name@domain.com).";
      case "phone": {
        if (!val) return "";
        const digits = val.replace(/[\s\-()+]/g, "");
        return /^\d{7,15}$/.test(digits)
          ? ""
          : "Enter a valid phone number (7–15 digits) or leave blank.";
      }
      case "message":
        return val ? "" : "Tell us what you need help with.";
    }
  };

  const handleChange = (key: FieldKey, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: validateField(key, value) || undefined }));
    }
  };

  const handleBlur = (key: FieldKey) => {
    const err = validateField(key, values[key]);
    setErrors((prev) => ({ ...prev, [key]: err || undefined }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const orderedKeys: FieldKey[] = [
      "firstName",
      "lastName",
      "email",
      "phone",
      "message",
    ];
    const refMap: Record<
      FieldKey,
      React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>
    > = {
      firstName: firstNameRef,
      lastName: lastNameRef,
      email: emailRef,
      phone: phoneRef,
      message: msgRef,
    };

    const nextErrors: Partial<Record<FieldKey, string>> = {};
    let invalidCount = 0;
    let firstInvalidKey: FieldKey | null = null;

    for (const key of orderedKeys) {
      const msg = validateField(key, values[key]);
      if (msg) {
        nextErrors[key] = msg;
        invalidCount++;
        if (!firstInvalidKey) firstInvalidKey = key;
      }
    }

    setErrors(nextErrors);

    if (firstInvalidKey) {
      setStatus({
        isError: true,
        text:
          invalidCount === 1
            ? "Please fix the highlighted field before submitting."
            : `Please complete the ${invalidCount} highlighted fields before submitting.`,
      });
      refMap[firstInvalidKey].current?.focus();
      return;
    }

    setStatus({
      isError: false,
      text: "Thanks — your query passed local validation. No live endpoint is connected yet; you can also write to team.edc@bitmesra.ac.in.",
    });
    setValues({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      message: "",
    });
  };

  const handleSocialClick = (e: React.MouseEvent<HTMLAnchorElement>, platform: string) => {
    e.preventDefault();
    setSocialNote(`${platform} handle will be linked before launch.`);
  };

  return (
    <>
      <main className="page-shell page-shell--contact">
        <section className="contact-stage" aria-labelledby="contact-title">
          <header className="contact-hero">
            <div className="contact-kicker">E-Summit 2027</div>
            <h1 id="contact-title" className="contact-hero__title" data-typewriter="">
              Contact<span className="contact-hero__accent">.</span>
            </h1>
            <p className="contact-hero__lead">
              We&rsquo;d love to hear from you &mdash; share a few details and we&rsquo;ll
              get back to you.
            </p>
          </header>

          <form
            className="contact-card"
            id="inquiry-form"
            noValidate
            aria-labelledby="contact-title"
            onSubmit={handleSubmit}
          >
            <div className="contact-row-2">
              <div
                className={`field-group${errors.firstName ? " field-group--invalid" : ""}`}
              >
                <label htmlFor="inq-first-name">
                  First Name <span className="field-req" aria-hidden="true">*</span>
                </label>
                <input
                  ref={firstNameRef}
                  id="inq-first-name"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  placeholder="Jane"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.firstName)}
                  value={values.firstName}
                  onChange={(e) => handleChange("firstName", e.target.value)}
                  onBlur={() => handleBlur("firstName")}
                />
                {errors.firstName ? (
                  <span className="field-error" id="err-first-name">
                    {errors.firstName}
                  </span>
                ) : null}
              </div>

              <div
                className={`field-group${errors.lastName ? " field-group--invalid" : ""}`}
              >
                <label htmlFor="inq-last-name">
                  Last Name <span className="field-req" aria-hidden="true">*</span>
                </label>
                <input
                  ref={lastNameRef}
                  id="inq-last-name"
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
                  placeholder="Smith"
                  required
                  aria-required="true"
                  aria-invalid={Boolean(errors.lastName)}
                  value={values.lastName}
                  onChange={(e) => handleChange("lastName", e.target.value)}
                  onBlur={() => handleBlur("lastName")}
                />
                {errors.lastName ? (
                  <span className="field-error" id="err-last-name">
                    {errors.lastName}
                  </span>
                ) : null}
              </div>
            </div>

            <div className={`field-group${errors.email ? " field-group--invalid" : ""}`}>
              <label htmlFor="inq-email">
                Email <span className="field-req" aria-hidden="true">*</span>
              </label>
              <input
                ref={emailRef}
                id="inq-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="jane@company.com"
                required
                aria-required="true"
                aria-invalid={Boolean(errors.email)}
                value={values.email}
                onChange={(e) => handleChange("email", e.target.value)}
                onBlur={() => handleBlur("email")}
              />
              {errors.email ? (
                <span className="field-error" id="err-email">
                  {errors.email}
                </span>
              ) : null}
            </div>

            <div className={`field-group${errors.phone ? " field-group--invalid" : ""}`}>
              <label htmlFor="inq-phone">
                Contact Number <span className="field-optional">(optional)</span>
              </label>
              <input
                ref={phoneRef}
                id="inq-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="9876543210"
                aria-invalid={Boolean(errors.phone)}
                value={values.phone}
                onChange={(e) => handleChange("phone", e.target.value)}
                onBlur={() => handleBlur("phone")}
              />
              {errors.phone ? (
                <span className="field-error" id="err-phone">
                  {errors.phone}
                </span>
              ) : null}
            </div>

            <div className={`field-group${errors.message ? " field-group--invalid" : ""}`}>
              <label htmlFor="inq-msg">
                Your Message <span className="field-req" aria-hidden="true">*</span>
              </label>
              <textarea
                ref={msgRef}
                id="inq-msg"
                name="message"
                rows={5}
                placeholder="Tell us what you need help with..."
                required
                aria-required="true"
                aria-invalid={Boolean(errors.message)}
                value={values.message}
                onChange={(e) => handleChange("message", e.target.value)}
                onBlur={() => handleBlur("message")}
              />
              {errors.message ? (
                <span className="field-error" id="err-msg">
                  {errors.message}
                </span>
              ) : null}
            </div>

            <div className="contact-card__foot">
              <p className="contact-card__note">
                By submitting, you agree to be contacted back regarding your query.
              </p>
              <button className="contact-submit" type="submit">
                Submit
              </button>
            </div>

            <p
              className={`form-status${status.isError ? " form-status--error" : ""}`}
              id="form-status"
              role="status"
              aria-live="polite"
            >
              {status.text}
            </p>
          </form>

          <p className="contact-alt">
            Prefer email?{" "}
            <a href="mailto:team.edc@bitmesra.ac.in">team.edc@bitmesra.ac.in</a>
          </p>
        </section>
      </main>

      <footer className="contact-footer">
        <div className="contact-footer__inner">
          <div className="contact-socials">
            <span className="contact-socials__label">Our Socials</span>
            <div className="contact-socials__row">
              <a
                className="social-circle"
                href="#socials"
                data-social="Facebook"
                aria-label="Facebook"
                onClick={(e) => handleSocialClick(e, "Facebook")}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
              </a>
              <a
                className="social-circle"
                href="#socials"
                data-social="Instagram"
                aria-label="Instagram"
                onClick={(e) => handleSocialClick(e, "Instagram")}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <a
                className="social-circle"
                href="#socials"
                data-social="LinkedIn"
                aria-label="LinkedIn"
                onClick={(e) => handleSocialClick(e, "LinkedIn")}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect width="4" height="12" x="2" y="9" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
              </a>
            </div>
            <p className="contact-socials__note" id="social-status" role="status" aria-live="polite">
              {socialNote}
            </p>
          </div>

          <nav className="contact-pill-nav" aria-label="Footer navigation">
            <TransitionLink className="footer-pill" href="/">
              Home
            </TransitionLink>
            <TransitionLink className="footer-pill" href="/speakers">
              Speakers
            </TransitionLink>
            <TransitionLink className="footer-pill" href="/events">
              Events
            </TransitionLink>
            <TransitionLink className="footer-pill" href="/sponsors">
              Sponsors
            </TransitionLink>
            <TransitionLink className="footer-pill" href="/venue">
              Venue
            </TransitionLink>
            <TransitionLink
              className="footer-pill is-current"
              href="/contact"
              aria-current="page"
            >
              Contact
            </TransitionLink>
          </nav>
        </div>
      </footer>
    </>
  );
}
