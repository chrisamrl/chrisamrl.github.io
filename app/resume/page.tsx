import { metaData, socialLinks } from "../config";
import { experience } from "../experience";
import "../profile.css";
import "./resume.css";

export const metadata = {
  title: "Résumé",
  description: "Christian Susanto’s engineering experience, education and technical skills.",
};

export default function Resume() {
  return (
    <article className="profile resume">
      <header>
        <div className="resume-bar">Résumé</div>
        <h1>{metaData.name}</h1>
        <div className="connect">
          <a href={socialLinks.email}>{socialLinks.email.replace("mailto:", "")}</a>
          <a href={socialLinks.github}>GitHub</a>
          <a href={socialLinks.linkedin}>LinkedIn</a>
        </div>
      </header>

      <section className="profile-section">
        <h2>Experience</h2>
        <ol>
          {experience.map(({ company, role, team, dates, detail }) => (
            <li key={`${company}-${team}`}>
              <strong>{company}</strong>
              <span className="period">{dates}</span>
              <div>{role} · {team}</div>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="profile-section">
        <h2>Education</h2>
        <ol>
          <li>
            <strong>University of British Columbia</strong>
            <span className="period">May 2026</span>
            <div>B.Sc. in Computer Science</div>
          </li>
          <li>
            <strong>University of Toronto</strong>
            <span className="period">Sep 2021 – Apr 2022</span>
            <div>Computer Science · Transferred to UBC after my first year</div>
          </li>
        </ol>
      </section>

      <section className="profile-section">
        <h2>Skills</h2>
        <dl>
          <dt>Languages</dt>
          <dd>C++, Java, Python, TypeScript, JavaScript, SQL, C, Bash</dd>
          <dt>Frameworks &amp; tools</dt>
          <dd>Spring, React, Node.js, AWS, Docker, Kubernetes, gRPC, Git</dd>
        </dl>
      </section>
    </article>
  );
}
