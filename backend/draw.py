import secrets


def draw_pairs(users, exclusions=()):
    """Randomized augmenting-path perfect matching; never returns a partial draw."""
    users = list(users)
    blocked = {tuple(pair) for pair in exclusions}
    choices = {u: [v for v in users if v != u and (u, v) not in blocked] for u in users}
    rng = secrets.SystemRandom()
    for values in choices.values():
        rng.shuffle(values)
    order = users[:]
    rng.shuffle(order)
    matched = {}

    def visit(giver, seen):
        for receiver in choices[giver]:
            if receiver in seen:
                continue
            seen.add(receiver)
            if receiver not in matched or visit(matched[receiver], seen):
                matched[receiver] = giver
                return True
        return False

    if len(users) < 3 or any(not visit(u, set()) for u in order):
        raise ValueError('Жеребьёвка невозможна: нужно минимум 3 участника и совместимые исключения.')
    return {giver: receiver for receiver, giver in matched.items()}
