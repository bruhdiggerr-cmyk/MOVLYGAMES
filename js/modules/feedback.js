(function (global) {
  function initFeedback({ trigger, getCurrentGame, webAppUrl }) {
    const feedbackDialog = document.getElementById('feedbackDialog');
    const feedbackRatingStep = document.getElementById('feedbackRatingStep');
    const feedbackDetailsStep = document.getElementById('feedbackDetailsStep');
    const feedbackThanks = document.getElementById('feedbackThanks');
    const feedbackPrivacy = document.getElementById('feedbackPrivacy');
    const feedbackStatus = document.getElementById('feedbackStatus');
    const feedbackNext = document.getElementById('feedbackNext');
    const feedbackSubmit = document.getElementById('feedbackSubmit');

    function resetFeedback() {
      document.querySelectorAll('input[name="feedbackRating"]').forEach(input => { input.checked = false; });
      document.getElementById('feedbackArea').value = '';
      document.getElementById('feedbackComment').value = '';
      feedbackRatingStep.hidden = false;
      feedbackDetailsStep.hidden = true;
      feedbackThanks.hidden = true;
      feedbackPrivacy.hidden = false;
      feedbackDialog.setAttribute('aria-labelledby', 'feedbackQuestion');
      feedbackNext.disabled = true;
      feedbackSubmit.disabled = false;
      feedbackStatus.textContent = '';
    }

    function openFeedback() {
      if (document.body.classList.contains('fake')) return;
      if (!feedbackDialog.open) feedbackDialog.showModal();
      feedbackDialog.querySelector('input[name="feedbackRating"]').focus();
    }
    trigger.onclick = openFeedback;
    document.addEventListener('keydown', event => {
      if (event.key.toLowerCase() !== 'f' || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
          event.defaultPrevented || feedbackDialog.open || document.body.classList.contains('fake')) return;
      const target = event.target;
      if (target instanceof Element &&
          (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]'))) return;
      event.preventDefault();
      openFeedback();
    });
    document.getElementById('feedbackClose').onclick = () => feedbackDialog.close();
    document.getElementById('feedbackDone').onclick = () => feedbackDialog.close();
    feedbackDialog.addEventListener('close', resetFeedback);
    feedbackDialog.addEventListener('click', event => {
      if (event.target === feedbackDialog) feedbackDialog.close();
    });
    document.querySelectorAll('input[name="feedbackRating"]').forEach(input => {
      input.addEventListener('change', () => { feedbackNext.disabled = false; });
    });
    feedbackNext.onclick = () => {
      feedbackRatingStep.hidden = true;
      feedbackDetailsStep.hidden = false;
      feedbackDialog.setAttribute('aria-labelledby', 'feedbackDetailsHeading');
      feedbackStatus.textContent = '';
      document.getElementById('feedbackArea').focus();
    };
    document.getElementById('feedbackBack').onclick = () => {
      feedbackDetailsStep.hidden = true;
      feedbackRatingStep.hidden = false;
      feedbackDialog.setAttribute('aria-labelledby', 'feedbackQuestion');
      feedbackStatus.textContent = '';
      feedbackDialog.querySelector('input[name="feedbackRating"]:checked')?.focus();
    };
    feedbackSubmit.onclick = async () => {
      const selectedRating = feedbackDialog.querySelector('input[name="feedbackRating"]:checked');
      if (!selectedRating) {
        feedbackStatus.textContent = 'Choose a satisfaction rating before submitting.';
        return;
      }
      if (!webAppUrl.trim()) {
        feedbackStatus.textContent = 'Feedback is not connected yet. Add the deployed Apps Script /exec URL to FEEDBACK_WEB_APP_URL in app.js.';
        return;
      }
      const currentGame = getCurrentGame();
      const payload = {
        rating: Number(selectedRating.value),
        area: document.getElementById('feedbackArea').value,
        comment: document.getElementById('feedbackComment').value.trim(),
        pageUrl: window.location.origin + window.location.pathname,
        gameTitle: currentGame ? currentGame.title : ''
      };

      feedbackSubmit.disabled = true;
      feedbackStatus.textContent = 'Sending your feedback…';
      try {
        const response = await fetch(webAppUrl.trim(), {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify(payload)
        });
        if (response.type !== 'opaque') {
          if (!response.ok) throw new Error('The feedback endpoint returned HTTP ' + response.status + '.');
          const result = await response.json();
          if (result.ok !== true) throw new Error('The feedback endpoint did not confirm the submission.');
          document.getElementById('feedbackThanksMessage').textContent = 'Your feedback was recorded. Thank you.';
        } else {
          document.getElementById('feedbackThanksMessage').textContent = 'Your request was sent. This page cannot confirm the cross-origin Apps Script response, so check the sheet if you need verification.';
        }
        feedbackDetailsStep.hidden = true;
        feedbackThanks.hidden = false;
        feedbackPrivacy.hidden = true;
        feedbackDialog.setAttribute('aria-labelledby', 'feedbackThanksHeading');
        feedbackDialog.querySelector('#feedbackDone').focus();
      } catch (error) {
        console.error('Feedback submission failed:', error);
        feedbackStatus.textContent = 'Could not send feedback. Check your connection and Apps Script URL, then try again.';
      } finally {
        feedbackSubmit.disabled = false;
      }
    };
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.initFeedback = initFeedback;
})(window);
