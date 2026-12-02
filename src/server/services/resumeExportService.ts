import PDFDocument from 'pdfkit';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
} from 'docx';
import type { CandidateProfile, TailoredResumeRecord } from '../../types/career.ts';

function getAccentHex(template: string): string {
  switch (template) {
    case 'Java Full Stack':
      return '#1D4ED8';
    case 'Backend Developer':
      return '#0F766E';
    case 'Frontend Developer':
      return '#6D28D9';
    case 'Minimal ATS':
      return '#111827';
    default:
      return '#1E3A8A';
  }
}

export async function renderTailoredResumePdf(
  resume: TailoredResumeRecord,
  profile: Partial<CandidateProfile>
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      margin: 46,
      size: 'A4',
      info: {
        Title: resume.title || `${profile.fullName || 'Candidate'} Resume`,
        Author: profile.fullName || 'Candidate',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const accent = getAccentHex(resume.template);
    const fullName = profile.fullName || 'Candidate';
    const contactParts = [
      profile.email,
      profile.phone,
      profile.location,
      profile.linkedinUrl,
      profile.githubUrl,
    ].filter(Boolean);

    // Header
    doc.font('Helvetica-Bold').fontSize(19).fillColor('#0F172A').text(fullName);
    if (profile.headline) {
      doc.moveDown(0.15);
      doc.font('Helvetica').fontSize(10.5).fillColor(accent).text(profile.headline);
    }
    if (contactParts.length > 0) {
      doc.moveDown(0.2);
      doc.font('Helvetica').fontSize(8.8).fillColor('#475569').text(contactParts.join('  |  '));
    }

    const addSectionHeader = (title: string) => {
      doc.moveDown(0.75);
      doc.font('Helvetica-Bold').fontSize(10.5).fillColor(accent).text(title.toUpperCase());
      const y = doc.y + 2;
      doc.moveTo(46, y).lineTo(549, y).lineWidth(0.75).strokeColor('#CBD5E1').stroke();
      doc.moveDown(0.35);
    };

    if (resume.summary?.trim()) {
      addSectionHeader('Professional Summary');
      doc.font('Helvetica').fontSize(9.5).fillColor('#1E293B').text(resume.summary, { lineGap: 2 });
    }

    if (resume.skills && resume.skills.length > 0) {
      addSectionHeader('Technical Skills');
      doc.font('Helvetica').fontSize(9.5).fillColor('#1E293B').text(resume.skills.join(', '), { lineGap: 2 });
    }

    if (resume.experiences && resume.experiences.length > 0) {
      addSectionHeader('Professional Experience');
      for (const exp of resume.experiences) {
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F172A').text(`${exp.role} — ${exp.company}`);
        const meta = [exp.duration, exp.location].filter(Boolean).join(' · ');
        if (meta) {
          doc.font('Helvetica-Oblique').fontSize(8.8).fillColor('#475569').text(meta);
        }
        for (const bullet of exp.bullets || []) {
          doc.font('Helvetica').fontSize(9.2).fillColor('#1E293B').text(`•  ${bullet}`, {
            indent: 10,
            lineGap: 1.5,
          });
        }
        doc.moveDown(0.35);
      }
    }

    if (resume.projects && resume.projects.length > 0) {
      addSectionHeader('Projects');
      for (const proj of resume.projects) {
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F172A').text(proj.title);
        if (proj.technologies?.length) {
          doc.font('Helvetica-Oblique').fontSize(8.6).fillColor('#475569').text(`Stack: ${proj.technologies.join(', ')}`);
        }
        if (proj.description) {
          doc.font('Helvetica').fontSize(9.2).fillColor('#1E293B').text(proj.description, { lineGap: 1.5 });
        }
        for (const b of proj.bullets || []) {
          doc.font('Helvetica').fontSize(9.2).fillColor('#1E293B').text(`•  ${b}`, {
            indent: 10,
            lineGap: 1.5,
          });
        }
        doc.moveDown(0.3);
      }
    }

    if (resume.education && resume.education.length > 0) {
      addSectionHeader('Education');
      for (const edu of resume.education) {
        const line = [edu.degree, edu.institution, edu.year, edu.grade].filter(Boolean).join(' — ');
        doc.font('Helvetica').fontSize(9.3).fillColor('#1E293B').text(line);
      }
    }

    if (resume.certifications && resume.certifications.length > 0) {
      addSectionHeader('Certifications');
      for (const cert of resume.certifications) {
        doc.font('Helvetica').fontSize(9.2).fillColor('#1E293B').text(`•  ${cert}`, { indent: 10 });
      }
    }

    if (resume.achievements && resume.achievements.length > 0) {
      addSectionHeader('Achievements');
      for (const ach of resume.achievements) {
        doc.font('Helvetica').fontSize(9.2).fillColor('#1E293B').text(`•  ${ach}`, { indent: 10 });
      }
    }

    doc.end();
  });
}

export async function renderTailoredResumeDocx(
  resume: TailoredResumeRecord,
  profile: Partial<CandidateProfile>
): Promise<Buffer> {
  const accent = getAccentHex(resume.template).replace('#', '');
  const fullName = profile.fullName || 'Candidate';
  const contactParts = [
    profile.email,
    profile.phone,
    profile.location,
    profile.linkedinUrl,
    profile.githubUrl,
  ].filter(Boolean);

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      children: [
        new TextRun({
          text: fullName,
          bold: true,
          size: 36,
          color: '0F172A',
        }),
      ],
    }),
  ];

  if (profile.headline) {
    children.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: profile.headline,
            size: 22,
            color: accent,
          }),
        ],
      })
    );
  }

  if (contactParts.length > 0) {
    children.push(
      new Paragraph({
        spacing: { after: 180 },
        children: [
          new TextRun({
            text: contactParts.join('  |  '),
            size: 18,
            color: '475569',
          }),
        ],
      })
    );
  }

  const pushHeading = (label: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 80 },
        border: {
          bottom: { color: 'CBD5E1', space: 4, style: BorderStyle.SINGLE, size: 6 },
        },
        children: [
          new TextRun({
            text: label.toUpperCase(),
            bold: true,
            size: 21,
            color: accent,
          }),
        ],
      })
    );
  };

  if (resume.summary?.trim()) {
    pushHeading('Professional Summary');
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [new TextRun({ text: resume.summary, size: 20, color: '1E293B' })],
      })
    );
  }

  if (resume.skills && resume.skills.length > 0) {
    pushHeading('Technical Skills');
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [new TextRun({ text: resume.skills.join(', '), size: 20, color: '1E293B' })],
      })
    );
  }

  if (resume.experiences && resume.experiences.length > 0) {
    pushHeading('Professional Experience');
    for (const exp of resume.experiences) {
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 40 },
          children: [
            new TextRun({ text: `${exp.role} — ${exp.company}`, bold: true, size: 21, color: '0F172A' }),
          ],
        })
      );
      const meta = [exp.duration, exp.location].filter(Boolean).join(' · ');
      if (meta) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: meta, italics: true, size: 18, color: '475569' })],
          })
        );
      }
      for (const bullet of exp.bullets || []) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40 },
            children: [new TextRun({ text: bullet, size: 20, color: '1E293B' })],
          })
        );
      }
    }
  }

  if (resume.projects && resume.projects.length > 0) {
    pushHeading('Projects');
    for (const proj of resume.projects) {
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 40 },
          children: [new TextRun({ text: proj.title, bold: true, size: 21, color: '0F172A' })],
        })
      );
      if (proj.technologies?.length) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: `Stack: ${proj.technologies.join(', ')}`, italics: true, size: 18, color: '475569' })],
          })
        );
      }
      if (proj.description) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [new TextRun({ text: proj.description, size: 20, color: '1E293B' })],
          })
        );
      }
      for (const b of proj.bullets || []) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40 },
            children: [new TextRun({ text: b, size: 20, color: '1E293B' })],
          })
        );
      }
    }
  }

  if (resume.education && resume.education.length > 0) {
    pushHeading('Education');
    for (const edu of resume.education) {
      const line = [edu.degree, edu.institution, edu.year, edu.grade].filter(Boolean).join(' — ');
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [new TextRun({ text: line, size: 20, color: '1E293B' })],
        })
      );
    }
  }

  if (resume.certifications && resume.certifications.length > 0) {
    pushHeading('Certifications');
    for (const cert of resume.certifications) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 40 },
          children: [new TextRun({ text: cert, size: 20, color: '1E293B' })],
        })
      );
    }
  }

  if (resume.achievements && resume.achievements.length > 0) {
    pushHeading('Achievements');
    for (const ach of resume.achievements) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 40 },
          children: [new TextRun({ text: ach, size: 20, color: '1E293B' })],
        })
      );
    }
  }

  const document = new Document({
    sections: [{ properties: {}, children }],
  });

  return Buffer.from(await Packer.toBuffer(document));
}
