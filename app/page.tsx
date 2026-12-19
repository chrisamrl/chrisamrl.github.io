import { FiArrowUpRight } from "react-icons/fi";
import { ClayStudio } from "./components/clay-studio";
import { socialLinks } from "./config";
import { experience } from "./experience";
import "./profile.css";

export default function Page() {
  return (
    <article className="profile">
      <header id="about" className="intro">
        <div>
          <h1>Christian<br />Susanto</h1>
          <p>
            Hi! I’m a software engineer @&nbsp;<a href="https://www.microsoft.com/">Microsoft</a>{" "}
            working on the OneDrive sync client (Core Sync).
          </p>
          <p>
            I’m into distributed systems, backend engineering, and figuring
            out how to make things faster.
          </p>
          <div className="connect" id="contact">
            <a href={socialLinks.email}>Email <FiArrowUpRight /></a>
            <a href={socialLinks.github}>GitHub <FiArrowUpRight /></a>
            <a href={socialLinks.linkedin}>LinkedIn <FiArrowUpRight /></a>
          </div>
        </div>
        <ClayStudio />
      </header>

      <section id="work" className="profile-section">
        <h2>Experience</h2>
        <ol>
          {experience.map(({ company, role, team, period }) => (
            <li key={`${company}-${team}`}>
              <strong>{company}</strong>
              <div>{role}<span>{team}</span></div>
              <span className="period">{period}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="life" className="profile-section">
        <h2>About me</h2>
        <div>
          <p>
            I graduated from UBC in May 2026 with a B.Sc. in Computer Science.
            I love mentoring, so feel free to <a href={socialLinks.email}>reach out</a>!
          </p>
          <p>
            I love exploring new places and trying new things.
            I tried pottery and dance and loved both!
          </p>
          <p>
            I’m also into hojicha and matcha (I love using my milk frother to
            whisk it... it’s more efficient).
            I’d love to open a café someday (fingers crossed) :)
          </p>
        </div>
      </section>
    </article>
  );
}
