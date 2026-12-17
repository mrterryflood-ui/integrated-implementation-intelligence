import type { Metadata } from "next";
import Link from "next/link";
import NavigationRehearsal from "./navigation-rehearsal";
import styles from "./rehearsal.module.css";

export const metadata: Metadata = {
  title: "Navigation rehearsal | Panorama",
  description: "Follow a fictional resident through a housing and transportation referral, one permission and one handoff at a time.",
};

export default function RehearsalPage() {
  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.frame}>
        <Link href="/get-help" prefetch={false} className={styles.back}>
          <span aria-hidden="true">←</span> Back to Get Help
        </Link>
        <header className={styles.intro}>
          <p className={styles.eyebrow}>Public rehearsal · Fictional case</p>
          <h1>Follow a request for help</h1>
          <p>A resident needs a housing lead and a ride. Follow who takes responsibility, what each provider can see, and who decides whether the help worked.</p>
        </header>
        <NavigationRehearsal />
      </div>
    </main>
  );
}
