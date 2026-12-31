(function (global) {
  function initAnnouncements() {
    const announcementTitle = document.getElementById('announceTitle');
    const announcementDialogTitle = document.getElementById('announcementDialogTitle');
    const announcementContent = document.getElementById('announcementContent');
    const announcementPageContent = document.getElementById('announcementPageContent');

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
    function loadContributorSplash(container, contributor) {
      const image = container.querySelector('.announcement-entry-avatar-image');
      const fallback = container.querySelector('.announcement-entry-avatar-fallback');
      if (!image || !fallback) return;
      const extensions = ['png', 'webp', 'jpg', 'jpeg', 'avif', 'gif', 'svg', 'bmp'];
      let extensionIndex = 0;
      image.addEventListener('load', () => {
        fallback.hidden = true;
        image.hidden = false;
      }, { once: true });
      image.addEventListener('error', () => {
        if (extensionIndex < extensions.length) {
          image.src = 'assets/contributors/' + encodeURIComponent(contributor) + '/splash.' + extensions[extensionIndex++];
        } else {
          console.warn('No contributor splash found for "' + contributor + '".');
        }
      });
      image.src = 'assets/contributors/' + encodeURIComponent(contributor) + '/splash.' + extensions[extensionIndex++];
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
      let contributor = '';
      const contributorIndex = lines.findIndex(line => /^\s*@c\s*:/i.test(line));
      if (contributorIndex >= 0) {
        const contributorMatch = /^\s*@c\s*:\s*([a-z0-9][a-z0-9_-]*)\s*:(.*)$/i.exec(lines[contributorIndex]);
        if (contributorMatch) {
          contributor = contributorMatch[1].toLowerCase();
          const remainder = contributorMatch[2].trim();
          if (remainder) lines[contributorIndex] = remainder;
          else lines.splice(contributorIndex, 1);
        }
      }
      let dateMarkup = '';
      const timeIndex = lines.findIndex(line => /^\s*@time\s*:/i.test(line));
      if (timeIndex >= 0) {
        const timeMatch = /^\s*@time\s*:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*:(.*)$/i.exec(lines[timeIndex]);
        if (timeMatch) {
          const month = Number(timeMatch[1]);
          const day = Number(timeMatch[2]);
          const year = Number(timeMatch[3]);
          const date = new Date(Date.UTC(year, month - 1, day));
          if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
            const published = date.toISOString().slice(0, 10);
            const label = new Intl.DateTimeFormat('en-US', {
              month: 'short',
              day: 'numeric',
              timeZone: 'UTC'
            }).format(date);
            dateMarkup = '<span class="announcement-entry-meta">posted on <time class="announcement-date" datetime="'
              + published + '">' + label + '</time></span>';
            const remainder = timeMatch[4].trim();
            if (remainder) lines[timeIndex] = remainder;
            else lines.splice(timeIndex, 1);
          }
        }
      }
      const headingIndex = lines.findIndex(line => /^\s*#\s+/.test(line));
      const title = headingIndex < 0
        ? 'Latest update'
        : lines[headingIndex].replace(/^\s*#\s+/, '').replace(/\s+#+\s*$/, '').trim() || 'Latest update';
      if (headingIndex >= 0) lines.splice(headingIndex, 1);
      const dateIndex = dateMarkup ? -1 : lines.findIndex(line => /^\s*(?:published|date):\s*\d{4}-\d{2}-\d{2}\s*$/i.test(line));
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
            dateMarkup = '<span class="announcement-entry-meta">posted on <time class="announcement-date" datetime="'
              + published + '">' + label + '</time></span>';
            lines.splice(dateIndex, 1);
          }
        }
      }
      announcementTitle.textContent = title;
      announcementDialogTitle.textContent = 'Announcements';
      const author = contributor || 'Movlygames';
      const markup = '<article class="announcement-entry">'
        + '<span class="announcement-entry-avatar" aria-hidden="true"><span class="announcement-entry-avatar-fallback">'
        + escapeAnnouncementHtml(author.charAt(0).toUpperCase())
        + '</span><img class="announcement-entry-avatar-image" alt="" hidden></span>'
        + '<header class="announcement-entry-header"><div class="announcement-entry-byline"><strong>'
        + escapeAnnouncementHtml(author) + '</strong>' + dateMarkup + '</div><h3 class="announcement-entry-title">'
        + escapeAnnouncementHtml(title) + '</h3></header>'
        + '<div class="announcement-entry-body">' + renderAnnouncementBody(lines.join('\n')) + '</div></article>';
      announcementContent.innerHTML = markup;
      announcementPageContent.innerHTML = markup;
      if (contributor) {
        loadContributorSplash(announcementContent, contributor);
        loadContributorSplash(announcementPageContent, contributor);
      }
      document.getElementById('announceText').textContent = 'Click to read the latest announcement';
    }

    return { renderAnnouncement };
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.initAnnouncements = initAnnouncements;
})(window);
