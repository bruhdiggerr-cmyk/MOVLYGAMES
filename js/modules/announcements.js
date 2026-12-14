(function (global) {
  function initAnnouncements() {
    const announcementTitle = document.getElementById('announceTitle');
    const announcementDialogTitle = document.getElementById('announcementDialogTitle');
    const announcementContent = document.getElementById('announcementContent');

    function escapeAnnouncementHtml(text) {
      return text.replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[ch]);
    }
    function formatAnnouncementInline(text) {
      const tokens = [];
      const stash = html => '\u0000' + (tokens.push(html) - 1) + '\u0000';
      const formatted = escapeAnnouncementHtml(text)
        .replace(/`([^`]+)`/g, (_, code) => stash('<code>' + code + '</code>'))
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, label, url) =>
          stash('<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>'))
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_]+)__/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/_([^_]+)_/g, '<em>$1</em>')
        .replace(/~~([^~]+)~~/g, '<del>$1</del>');
      return formatted.replace(/\u0000(\d+)\u0000/g, (_, idx) => tokens[Number(idx)]);
    }
    function renderAnnouncementBody(markdown) {
      const output = [];
      let paragraph = [];
      let listTag = '';
      let codeLines = null;
      const flushParagraph = () => {
        if (paragraph.length) output.push('<p>' + paragraph.map(formatAnnouncementInline).join('<br>') + '</p>');
        paragraph = [];
      };
      const closeList = () => {
        if (listTag) output.push('</' + listTag + '>');
        listTag = '';
      };
      for (const line of markdown.split(/\r?\n/)) {
        if (codeLines) {
          if (/^\s*```/.test(line)) {
            output.push('<pre><code>' + escapeAnnouncementHtml(codeLines.join('\n')) + '</code></pre>');
            codeLines = null;
          } else codeLines.push(line);
          continue;
        }
        if (/^\s*```/.test(line)) {
          flushParagraph();
          closeList();
          codeLines = [];
          continue;
        }
        if (!line.trim()) {
          flushParagraph();
          closeList();
          continue;
        }
        const heading = /^(#{2,6})\s+(.+)$/.exec(line);
        const unordered = /^\s*[-*+]\s+(.+)$/.exec(line);
        const ordered = /^\s*\d+[.)]\s+(.+)$/.exec(line);
        const quote = /^\s*>\s?(.*)$/.exec(line);
        if (heading) {
          flushParagraph();
          closeList();
          const level = heading[1].length;
          output.push('<h' + level + '>' + formatAnnouncementInline(heading[2]) + '</h' + level + '>');
        } else if (unordered || ordered) {
          flushParagraph();
          const tag = unordered ? 'ul' : 'ol';
          if (listTag !== tag) {
            closeList();
            listTag = tag;
            output.push('<' + listTag + '>');
          }
          output.push('<li>' + formatAnnouncementInline((unordered || ordered)[1]) + '</li>');
        } else if (quote) {
          flushParagraph();
          closeList();
          output.push('<blockquote><p>' + formatAnnouncementInline(quote[1]) + '</p></blockquote>');
        } else if (/^\s*([-*_])\s*\1\s*\1+\s*$/.test(line)) {
          flushParagraph();
          closeList();
          output.push('<hr>');
        } else {
          closeList();
          paragraph.push(line.trim());
        }
      }
      flushParagraph();
      closeList();
      if (codeLines) output.push('<pre><code>' + escapeAnnouncementHtml(codeLines.join('\n')) + '</code></pre>');
      return output.join('') || '<p>No additional details.</p>';
    }
    function renderAnnouncement(markdown) {
      const lines = markdown.split(/\r?\n/);
      const headingIndex = lines.findIndex(line => /^\s*#\s+/.test(line));
      const title = headingIndex < 0
        ? 'Latest update'
        : lines[headingIndex].replace(/^\s*#\s+/, '').replace(/\s+#+\s*$/, '').trim() || 'Latest update';
      if (headingIndex >= 0) lines.splice(headingIndex, 1);
      const dateIndex = lines.findIndex(line => /^\s*(?:published|date):\s*\d{4}-\d{2}-\d{2}\s*$/i.test(line));
      let dateMarkup = '';
      if (dateIndex >= 0) {
        const dateMatch = /^\s*(?:published|date):\s*(\d{4}-\d{2}-\d{2})\s*$/i.exec(lines[dateIndex]);
        if (dateMatch) {
          const published = dateMatch[1];
          const date = new Date(published + 'T00:00:00Z');
          if (!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === published) {
            const label = new Intl.DateTimeFormat('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              timeZone: 'UTC'
            }).format(date);
            dateMarkup = '<time class="announcement-date" datetime="' + published + '">' + label + '</time>';
            lines.splice(dateIndex, 1);
          }
        }
      }
      announcementTitle.textContent = title;
      announcementDialogTitle.textContent = 'Announcements';
      announcementContent.innerHTML = '<article class="announcement-entry"><h3 class="announcement-entry-title">'
        + escapeAnnouncementHtml(title) + '</h3>' + dateMarkup + renderAnnouncementBody(lines.join('\n')) + '</article>';
      document.getElementById('announceText').textContent = 'Click to read the latest announcement';
    }

    return { renderAnnouncement };
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.initAnnouncements = initAnnouncements;
})(window);
